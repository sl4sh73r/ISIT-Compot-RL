import os
import numpy as np
import pandas as pd
from datetime import datetime
from stable_baselines3 import PPO
from stable_baselines3.common.callbacks import EvalCallback, BaseCallback
from stable_baselines3.common.monitor import Monitor
from stable_baselines3.common.evaluation import evaluate_policy
from envs.compot_env import CompotEnv

def train_model(learning_rate=3e-4, n_steps=2048, batch_size=64, gamma=0.99, total_timesteps=1000000,
                eval_interval=10000, n_eval_episodes=10, checkpoint_interval=50000, log_dir="./logs"):
    """
    Train PPO model on CompotEnv with evaluation and logging.
    """
    # Create directories
    os.makedirs(log_dir, exist_ok=True)
    os.makedirs("./models", exist_ok=True)
    os.makedirs("./experiments", exist_ok=True)

    # Create environment
    env = CompotEnv()
    eval_env = Monitor(CompotEnv())

    # PPO model with better hyperparameters for this task
    model = PPO(
        "MlpPolicy", 
        env, 
        learning_rate=learning_rate, 
        n_steps=n_steps,
        batch_size=batch_size, 
        gamma=gamma, 
        gae_lambda=0.95,
        clip_range=0.2,
        ent_coef=0.01,  # Encourage exploration
        verbose=1, 
        tensorboard_log=log_dir,
        policy_kwargs=dict(net_arch=[128, 128, 64])  # Bigger network
    )

    # Eval callback
    eval_callback = EvalCallback(eval_env, best_model_save_path="./models/",
                                 log_path=log_dir, eval_freq=eval_interval,
                                 n_eval_episodes=n_eval_episodes, deterministic=True)

    # Metrics storage
    metrics = []
    
    # Episode tracking callback for real-time metrics
    class EpisodeMetricsCallback(BaseCallback):
        def __init__(self, metrics_list, log_dir, verbose=0):
            super().__init__(verbose)
            self.metrics_list = metrics_list
            self.log_dir = log_dir
            self.episode_count = 0
            self.episode_rewards = []
            self.episode_lengths = []
            self.current_episode_reward = 0
            self.current_episode_length = 0
            self.best_reward = -np.inf
            
        def _on_step(self):
            # Accumulate reward
            self.current_episode_reward += self.locals['rewards'][0]
            self.current_episode_length += 1
            
            # Check if episode is done
            if self.locals['dones'][0]:
                self.episode_count += 1
                
                # Get episode info from the environment
                info = self.locals.get('infos', [{}])[0]
                lifts = info.get('lifts', 0)
                dispersion = info.get('dispersion', 0)
                success = info.get('success', False)  # Get actual success from environment
                
                # Store metric
                metric_data = {
                    "episode": self.episode_count,
                    "reward": float(self.current_episode_reward),
                    "lifts": int(lifts),
                    "dispersion": float(dispersion),
                    "steps": int(self.current_episode_length),
                    "success": bool(success),
                    "timestamp": datetime.now().isoformat()
                }
                
                self.metrics_list.append(metric_data)
                
                # Save to CSV every episode
                df = pd.DataFrame(self.metrics_list)
                df.to_csv(os.path.join(self.log_dir, "metrics.csv"), index=False)
                
                # Print progress
                if self.episode_count % 10 == 0:
                    print(f"📊 Episode {self.episode_count}: reward={self.current_episode_reward:.2f}, lifts={lifts}, success={success}")
                
                # Save model every 250 episodes or if best reward
                if self.episode_count % 250 == 0 or self.current_episode_reward > self.best_reward:
                    os.makedirs("./models", exist_ok=True)
                    self.model.save("./models/best_model.zip")
                    if self.current_episode_reward > self.best_reward:
                        self.best_reward = self.current_episode_reward
                        print(f"💾 Saved new best model (reward={self.current_episode_reward:.2f})")
                
                # Reset for next episode
                self.current_episode_reward = 0
                self.current_episode_length = 0
                
            return True

    # Custom callback for CSV logging
    class MetricsCallback(EvalCallback):
        def __init__(self, eval_env, eval_freq, n_eval_episodes, metrics_list):
            super().__init__(eval_env, eval_freq=eval_freq, n_eval_episodes=n_eval_episodes)
            self.metrics_list = metrics_list

        def _on_step(self):
            if self.eval_freq > 0 and self.n_calls % self.eval_freq == 0:
                # Run evaluation - returns arrays of rewards and lengths
                episode_rewards, episode_lengths = evaluate_policy(
                    self.model, 
                    self.eval_env,
                    n_eval_episodes=self.n_eval_episodes,
                    return_episode_rewards=True,
                    deterministic=True
                )
                
                # Convert to numpy arrays if needed
                if not isinstance(episode_rewards, np.ndarray):
                    episode_rewards = np.array([episode_rewards])
                if not isinstance(episode_lengths, np.ndarray):
                    episode_lengths = np.array([episode_lengths])
                
                mean_reward = float(np.mean(episode_rewards))
                std_reward = float(np.std(episode_rewards))
                mean_length = float(np.mean(episode_lengths))

                # Calculate success rate (reward > 190 means success)
                success_rate = float(np.sum(episode_rewards > 190) / len(episode_rewards))
                
                # Simplified metrics (since we don't have direct access to env infos)
                # Use approximations based on reward structure
                estimated_lifts = max(0, (200 - mean_reward) / 1.0)  # Rough estimate from penalties
                estimated_dispersion = max(0, 20 - (mean_reward + 10) / 10)  # Rough estimate

                timestamp = datetime.now().isoformat()
                metric_data = {
                    "episode": int(self.n_calls // self.eval_freq),
                    "reward": mean_reward,
                    "lifts": estimated_lifts,
                    "dispersion": estimated_dispersion,
                    "steps": mean_length,
                    "success": success_rate > 0.5,
                    "timestamp": timestamp
                }
                
                self.metrics_list.append(metric_data)
                
                print(f"\n📊 Metrics at {self.n_calls} steps: reward={mean_reward:.2f}, success_rate={success_rate:.2%}")

                # Save to CSV
                df = pd.DataFrame(self.metrics_list)
                df.to_csv(os.path.join(log_dir, "metrics.csv"), index=False)

            return True

    # Train with both callbacks
    episode_callback = EpisodeMetricsCallback(metrics, log_dir)
    eval_callback_full = MetricsCallback(eval_env, eval_interval, n_eval_episodes, metrics)
    
    model.learn(total_timesteps=total_timesteps, callback=[eval_callback, episode_callback, eval_callback_full])

    # Save final model
    model.save("./models/final_model")

    return model

if __name__ == "__main__":
    train_model()