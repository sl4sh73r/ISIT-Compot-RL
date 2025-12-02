import React, { useState, useEffect } from 'react';
import GameView from './components/GameView';
import Controls from './components/Controls';
import TrainMonitor from './components/TrainMonitor';
import EpisodeTable from './components/EpisodeTable';

interface AccuracyInfo {
  accuracy: number;
  success_rate: string;
  avg_lifts: number;
  avg_steps: number;
}

const App: React.FC = () => {
  const [glasses, setGlasses] = useState<number[]>([5, 10, 25, 30, 30]);
  const [metrics, setMetrics] = useState<any[]>([]);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [selectedSource, setSelectedSource] = useState<number | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null);
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [accuracyNotification, setAccuracyNotification] = useState<AccuracyInfo | null>(null);
  const [resetNotification, setResetNotification] = useState<{message: string, deleted: string[]} | null>(null);

  // Initialize: load state from server
  useEffect(() => {
    const initializeState = async () => {
      try {
        const response = await fetch('http://localhost:8000/reset');
        const data = await response.json();
        if (data.state) {
          setGlasses(data.state);
        }
      } catch (error) {
        console.error('Failed to initialize state:', error);
      }
    };
    initializeState();
  }, []);

  // WebSocket for real-time metrics - always connected with auto-reconnect
  useEffect(() => {
    let reconnectTimer: NodeJS.Timeout;
    let isConnecting = false;
    
    const connectWebSocket = () => {
      if (isConnecting) return;
      isConnecting = true;
      
      console.log('📡 Connecting to WebSocket...');
      const websocket = new WebSocket('ws://localhost:8000/ws/metrics');
      
      websocket.onopen = () => {
        console.log('✅ WebSocket connected');
        isConnecting = false;
        // Clear any reconnection timer
        if (reconnectTimer) clearTimeout(reconnectTimer);
      };
      
      websocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        console.log('📊 Received metric:', data);
        setMetrics(prev => {
          // Проверяем, не дублируется ли эпизод
          const exists = prev.find(m => m.episode === data.episode);
          if (exists) {
            return prev; // Не добавляем дубликат
          }
          
          const updated = [...prev, data].sort((a, b) => a.episode - b.episode);
          // Храним ВСЕ эпизоды для полноэкранного режима
          return updated; // Не ограничиваем количество!
        });
      };
      
      websocket.onerror = (error) => {
        console.error('❌ WebSocket error:', error);
        isConnecting = false;
      };
      
      websocket.onclose = () => {
        console.log('🔌 WebSocket closed');
        isConnecting = false;
        setWs(null);
        
        // Try to reconnect after 3 seconds
        reconnectTimer = setTimeout(() => {
          console.log('🔄 Attempting to reconnect...');
          connectWebSocket();
        }, 3000);
      };
      
      setWs(websocket);
    };
    
    connectWebSocket();
    
    // Cleanup function
    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, []); // Connect once on mount

  // Poll training status
  useEffect(() => {
    const checkTrainingStatus = async () => {
      try {
        const response = await fetch('http://localhost:8000/training_status');
        const data = await response.json();
        setIsTraining(data.is_training);
      } catch (error) {
        console.error('Failed to check training status:', error);
      }
    };
    
    checkTrainingStatus();
    const interval = setInterval(checkTrainingStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleStep = async (action: number) => {
    const response = await fetch('http://localhost:8000/step', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await response.json();
    setGlasses(data.state);
    // Reset selection after step
    setSelectedSource(null);
    setSelectedTarget(null);
  };

  const handleGlassClick = (index: number) => {
    if (selectedSource === null) {
      setSelectedSource(index);
    } else if (selectedTarget === null && index !== selectedSource) {
      setSelectedTarget(index);
    } else {
      // Reset if clicking same or reselecting
      setSelectedSource(index);
      setSelectedTarget(null);
    }
  };

  const handleStartTraining = async () => {
    await fetch('http://localhost:8000/start_training', { method: 'POST' });
    setIsTraining(true);
  };

  const handleStopTraining = async () => {
    try {
      const response = await fetch('http://localhost:8000/stop_training', { method: 'POST' });
      const data = await response.json();
      setIsTraining(false);
      
      console.log('Stop training response:', data);
      
      // Show accuracy information if available
      if (data.accuracy) {
        if (data.accuracy.error) {
          // Show error message
          window.alert(`⚠️ ${data.accuracy.error}\n\nМодель ещё не обучена. Продолжите обучение до сохранения первой лучшей модели.`);
        } else {
          // Show success notification
          setAccuracyNotification(data.accuracy);
          // Auto-hide notification after 10 seconds
          setTimeout(() => setAccuracyNotification(null), 10000);
        }
      }
    } catch (error) {
      console.error('Failed to stop training:', error);
      setIsTraining(false);
    }
  };

  const handleReset = async () => {
    try {
      const response = await fetch('http://localhost:8000/reset');
      const data = await response.json();
      if (data.state) {
        setGlasses(data.state);
        setSelectedSource(null);
        setSelectedTarget(null);
      }
    } catch (error) {
      console.error('Failed to reset:', error);
    }
  };

  const handleResetModel = async () => {
    if (!window.confirm('🗑️ Вы уверены? Это удалит ВСЮ обученную модель и метрики!')) {
      return;
    }
    
    try {
      const response = await fetch('http://localhost:8000/reset_model', { method: 'POST' });
      const data = await response.json();
      
      // Clear metrics from UI
      setMetrics([]);
      
      // Show success notification as popup
      setResetNotification({
        message: data.message,
        deleted: data.deleted || ['models', 'metrics', 'logs']
      });
      
      // Auto-hide after 8 seconds
      setTimeout(() => setResetNotification(null), 8000);
    } catch (error) {
      console.error('Failed to reset model:', error);
      setResetNotification({
        message: 'Ошибка при сбросе модели',
        deleted: []
      });
      setTimeout(() => setResetNotification(null), 5000);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 text-white p-6">
      <div className="max-w-7xl mx-auto">
        <header className="text-center mb-8">
          <div className="flex items-center justify-center gap-4 mb-3">
            <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent" style={{ textShadow: '0 4px 12px rgba(79,195,247,0.4)' }}>
              💧 Compot RL
            </h1>
            {isTraining && (
              <span className="flex items-center gap-2 bg-green-600 bg-opacity-80 px-4 py-2 rounded-full text-sm font-semibold animate-pulse">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
                🤖 Обучение активно
              </span>
            )}
          </div>
          <p className="text-xl text-blue-200 mb-2">Игра в переливание компота с обучением с подкреплением</p>
          <div className="bg-gray-800 bg-opacity-70 backdrop-blur-sm rounded-lg p-4 max-w-3xl mx-auto border border-blue-500 border-opacity-30">
            <p className="text-sm text-gray-300 leading-relaxed">
              🎯 <strong>Цель:</strong> Уравнять уровни компота во всех стаканах до 20 единиц каждый.<br/>
              🎮 <strong>Управление:</strong> Кликните на стакан-источник, затем на цель, укажите количество и нажмите "Перелить".<br/>
              🤖 <strong>Обучение:</strong> Запустите PPO-агента и наблюдайте, как он учится оптимальной стратегии переливания.
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-gray-800 bg-opacity-60 backdrop-blur-sm rounded-xl p-6 border border-blue-500 border-opacity-30 shadow-2xl">
            <h2 className="text-2xl font-bold mb-4 text-blue-300">🥤 Игровое поле</h2>
            <GameView
              glasses={glasses}
              onGlassClick={handleGlassClick}
              selectedSource={selectedSource}
              selectedTarget={selectedTarget}
            />
            <Controls
              onStep={handleStep}
              onStart={handleStartTraining}
              onStop={handleStopTraining}
              onReset={handleReset}
              onResetModel={handleResetModel}
              onGlassClick={handleGlassClick}
              selectedSource={selectedSource}
              selectedTarget={selectedTarget}
              glasses={glasses}
            />
          </div>
          
          <div className="space-y-6">
            <div className="bg-gray-800 bg-opacity-60 backdrop-blur-sm rounded-xl p-6 border border-blue-500 border-opacity-30 shadow-2xl">
              <h2 className="text-2xl font-bold mb-4 text-blue-300">📊 Метрики обучения</h2>
              <TrainMonitor metrics={metrics} />
            </div>
            <div className="bg-gray-800 bg-opacity-60 backdrop-blur-sm rounded-xl p-6 border border-blue-500 border-opacity-30 shadow-2xl">
              <h2 className="text-2xl font-bold mb-4 text-blue-300">📋 История эпизодов</h2>
              <EpisodeTable metrics={metrics} />
            </div>
          </div>
        </div>
      </div>

      {/* Accuracy Notification Popup */}
      {accuracyNotification && (
        <div className="fixed top-6 right-6 z-50 animate-slide-in">
          <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl shadow-2xl border-2 border-green-400 p-6 max-w-md">
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                🎓 Обучение завершено!
              </h3>
              <button 
                onClick={() => setAccuracyNotification(null)}
                className="text-white hover:text-gray-200 text-2xl leading-none"
              >
                ×
              </button>
            </div>
            
            <div className="space-y-3 text-white">
              <div className="bg-white bg-opacity-20 rounded-lg p-3 backdrop-blur">
                <div className="text-sm text-gray-100 mb-1">Точность модели</div>
                <div className="text-3xl font-bold">{accuracyNotification.accuracy}%</div>
              </div>
              
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div className="bg-white bg-opacity-15 rounded p-2 text-center">
                  <div className="text-gray-200 text-xs">Успешно</div>
                  <div className="font-semibold">{accuracyNotification.success_rate}</div>
                </div>
                <div className="bg-white bg-opacity-15 rounded p-2 text-center">
                  <div className="text-gray-200 text-xs">Подъемы</div>
                  <div className="font-semibold">{accuracyNotification.avg_lifts}</div>
                </div>
                <div className="bg-white bg-opacity-15 rounded p-2 text-center">
                  <div className="text-gray-200 text-xs">Шаги</div>
                  <div className="font-semibold">{accuracyNotification.avg_steps}</div>
                </div>
              </div>
              
              <div className="text-center pt-2 text-lg font-semibold">
                {accuracyNotification.accuracy >= 90 
                  ? '🏆 Отличный результат!' 
                  : accuracyNotification.accuracy >= 70 
                  ? '✨ Хороший результат!' 
                  : '💪 Продолжайте обучение!'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Model Notification Popup */}
      {resetNotification && (
        <div className="fixed top-6 right-6 z-50 animate-slide-in">
          <div className="bg-gradient-to-br from-orange-600 to-red-600 rounded-xl shadow-2xl border-2 border-orange-400 p-6 max-w-md">
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                🗑️ Модель сброшена
              </h3>
              <button 
                onClick={() => setResetNotification(null)}
                className="text-white hover:text-gray-200 text-2xl leading-none"
              >
                ×
              </button>
            </div>
            
            <div className="space-y-3 text-white">
              <div className="bg-white bg-opacity-20 rounded-lg p-3 backdrop-blur">
                <div className="text-sm text-gray-100 mb-2">Статус</div>
                <div className="text-lg font-semibold">{resetNotification.message}</div>
              </div>
              
              {resetNotification.deleted.length > 0 && (
                <div className="bg-white bg-opacity-15 rounded-lg p-3">
                  <div className="text-xs text-gray-200 mb-1">Удалено:</div>
                  <ul className="text-sm space-y-1">
                    {resetNotification.deleted.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <span className="text-red-300">✓</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              <div className="text-center pt-2 text-sm text-gray-200">
                💡 Начните новое обучение с нуля
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;