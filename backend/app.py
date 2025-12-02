import asyncio
import json
import os
import subprocess
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import numpy as np
from stable_baselines3 import PPO
from envs.compot_env import CompotEnv

class StepRequest(BaseModel):
    action: int

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("Starting FastAPI app")
    yield
    # Shutdown
    print("Shutting down FastAPI app")
    # Graceful shutdown logic if needed

app = FastAPI(lifespan=lifespan)

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variable for training process
training_process = None

@app.post("/start_training")
async def start_training():
    global training_process
    if training_process and training_process.poll() is None:
        return {"message": "Training already running"}
    # Get the directory where app.py is located
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    train_path = os.path.join(backend_dir, "train.py")
    training_process = subprocess.Popen(["python3", train_path], cwd=backend_dir)
    return {"message": "Training started"}

@app.post("/stop_training")
async def stop_training():
    global training_process
    if training_process and training_process.poll() is None:
        training_process.terminate()
        # Wait for process to finish
        training_process.wait(timeout=5)
        
        # Evaluate model accuracy
        accuracy_info = evaluate_model_accuracy()
        
        return {
            "message": "Training stopped", 
            "accuracy": accuracy_info
        }
    return {"message": "No training running"}

@app.post("/reset_model")
async def reset_model():
    """Delete all trained models and metrics to start fresh."""
    global training_process
    
    # Stop training if running
    if training_process and training_process.poll() is None:
        training_process.terminate()
        training_process.wait(timeout=5)
    
    import shutil
    
    try:
        # Delete models folder contents
        models_dir = "models"
        if os.path.exists(models_dir):
            shutil.rmtree(models_dir)
            os.makedirs(models_dir)
        
        # Delete metrics CSV
        metrics_file = "logs/metrics.csv"
        if os.path.exists(metrics_file):
            os.remove(metrics_file)
        
        # Delete tensorboard logs
        logs_dir = "logs"
        if os.path.exists(logs_dir):
            for item in os.listdir(logs_dir):
                item_path = os.path.join(logs_dir, item)
                if os.path.isdir(item_path) and item.startswith("PPO_"):
                    shutil.rmtree(item_path)
        
        return {
            "message": "Model reset successful",
            "deleted": ["models", "metrics.csv", "tensorboard_logs"]
        }
    except Exception as e:
        return {
            "message": "Model reset failed",
            "error": str(e)
        }

def evaluate_model_accuracy():
    """Evaluate the trained model on 100 test episodes."""
    try:
        model_path = os.path.join(os.path.dirname(__file__), "models", "best_model.zip")
        if not os.path.exists(model_path):
            print(f"⚠️ No trained model found for evaluation at {model_path}")
            return {"error": "No trained model found"}
        
        print(f"📊 Evaluating model from {model_path}...")
        
        # Load model and environment
        model = PPO.load(model_path)
        env = CompotEnv()
        
        # Run 100 test episodes
        num_episodes = 100
        successes = 0
        total_lifts = 0
        total_steps = 0
        
        for ep in range(num_episodes):
            obs, _ = env.reset()
            done = False
            episode_terminated = False
            while not done:
                action, _ = model.predict(obs, deterministic=False)  # Allow exploration
                # Convert action to int if needed
                action = int(action)
                obs, reward, terminated, truncated, info = env.step(action)
                done = terminated or truncated
                if terminated:
                    episode_terminated = True
            
            # Check if successful (terminated means goal reached, not truncated)
            if episode_terminated:
                successes += 1
                if ep < 5:  # Debug first 5 successes
                    print(f"    ✓ Episode {ep+1} SUCCESS: steps={info['steps']}, lifts={info['lifts']}, glasses={env.glasses}")
            elif ep < 5:  # Debug first 5 failures
                print(f"    ✗ Episode {ep+1} FAILED: steps={info['steps']}, lifts={info['lifts']}, glasses={env.glasses}")
            
            total_lifts += info['lifts']
            total_steps += info['steps']
            
            if (ep + 1) % 100 == 0:
                print(f"  Evaluated {ep + 1}/{num_episodes} episodes... (successes so far: {successes})")
        
        accuracy = (successes / num_episodes) * 100
        avg_lifts = total_lifts / num_episodes
        avg_steps = total_steps / num_episodes
        
        print(f"✅ Evaluation complete: {accuracy}% accuracy")
        
        return {
            "accuracy": round(accuracy, 2),
            "success_rate": f"{successes}/{num_episodes}",
            "avg_lifts": round(avg_lifts, 2),
            "avg_steps": round(avg_steps, 2)
        }
    except Exception as e:
        return {"error": str(e)}

@app.websocket("/ws/metrics")
async def websocket_metrics(websocket: WebSocket):
    await websocket.accept()
    last_sent_episode = -1
    first_load = True
    metrics_path = os.path.join(os.path.dirname(__file__), "logs", "metrics.csv")
    print(f"📡 WebSocket connected for metrics streaming (path: {metrics_path})")
    
    try:
        while True:
            # Check if connection is still alive before processing
            if websocket.client_state.name != 'CONNECTED':
                print("🔌 WebSocket no longer connected, exiting loop")
                break
                
            if os.path.exists(metrics_path):
                try:
                    # Read latest metrics with pandas for robustness
                    import pandas as pd
                    df = pd.read_csv(metrics_path)
                    
                    if len(df) > 0:
                        if first_load:
                            # On first connection, send ALL historical metrics
                            print(f"📚 Sending ALL {len(df)} historical metrics...")
                            new_metrics = df  # Отправляем все данные
                            first_load = False
                        else:
                            # Get all new metrics since last sent
                            new_metrics = df[df['episode'] > last_sent_episode]
                        
                        for _, row in new_metrics.iterrows():
                            # Double-check connection state before sending each message
                            if websocket.client_state.name != 'CONNECTED':
                                print("🔌 WebSocket disconnected during send, stopping")
                                return
                                
                            metric = {
                                "episode": int(row['episode']),
                                "reward": float(row['reward']),
                                "lifts": float(row['lifts']),
                                "dispersion": float(row['dispersion']),
                                "steps": float(row['steps']),
                                "success": bool(row['success']),
                                "timestamp": str(row['timestamp'])
                            }
                            
                            try:
                                await websocket.send_json(metric)
                                last_sent_episode = int(row['episode'])
                                print(f"📤 Sent metric: episode={metric['episode']}, reward={metric['reward']:.2f}")
                            except Exception as send_error:
                                print(f"❌ Error sending metric: {send_error}")
                                return
                                
                except Exception as e:
                    print(f"❌ Error reading metrics: {e}")
            
            await asyncio.sleep(2)  # Check every 2 seconds
    except WebSocketDisconnect:
        print("🔌 WebSocket disconnected by client")
    except Exception as e:
        print(f"❌ WebSocket error: {e}")
    finally:
        print("🔚 WebSocket connection handler finished")

# Initialize environment for manual steps
env_manual = CompotEnv()
initial_obs, _ = env_manual.reset()

# Load model for inference (if exists)
model_path = "models/best_model.zip"
inference_model = None
if os.path.exists(model_path):
    try:
        inference_model = PPO.load(model_path)
        print(f"✅ Loaded model from {model_path}")
    except Exception as e:
        print(f"⚠️ Could not load model: {e}")

@app.get("/reset")
async def reset_env():
    """Reset environment and return initial state"""
    obs, _ = env_manual.reset()
    return {
        "state": env_manual.glasses.tolist(),
        "observation": obs.tolist()
    }

@app.post("/step")
async def step_inference(request: StepRequest):
    """Execute one action in the environment"""
    action = request.action
    obs, reward, terminated, truncated, info = env_manual.step(action)
    
    # If episode done, reset automatically
    if terminated or truncated:
        obs, _ = env_manual.reset()
    
    return {
        "state": env_manual.glasses.tolist(),
        "observation": obs.tolist(),
        "reward": float(reward),
        "done": bool(terminated or truncated),
        "info": {k: float(v) if isinstance(v, (np.floating, np.integer)) else v for k, v in info.items()}
    }

@app.get("/training_status")
async def training_status():
    """Get training status and latest metrics"""
    status = {
        "is_training": training_process is not None and training_process.poll() is None,
        "metrics_file_exists": os.path.exists("logs/metrics.csv"),
        "latest_metric": None
    }
    
    if status["metrics_file_exists"]:
        try:
            import pandas as pd
            df = pd.read_csv("logs/metrics.csv")
            if len(df) > 0:
                latest = df.iloc[-1]
                status["latest_metric"] = {
                    "episode": int(latest['episode']),
                    "reward": float(latest['reward']),
                    "success": bool(latest['success'])
                }
        except Exception as e:
            status["error"] = str(e)
    
    return status

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)