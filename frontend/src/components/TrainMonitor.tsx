import React, { useState, useRef, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import zoomPlugin from 'chartjs-plugin-zoom';
import { createPortal } from 'react-dom';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  zoomPlugin
);

interface Metrics {
  episode: number;
  reward: number;
  lifts: number;
  dispersion: number;
  steps: number;
}

interface Props {
  metrics: Metrics[];
}

const TrainMonitor: React.FC<Props> = ({ metrics }) => {
  const [expandedChart, setExpandedChart] = useState<string | null>(null);
  const chartRef = useRef<ChartJS<'line'>>(null);

  // Закрытие по ESC
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && expandedChart) {
        setExpandedChart(null);
      }
    };

    if (expandedChart) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [expandedChart]);

  if (metrics.length === 0) {
    return (
      <div className="text-center p-8">
        <p className="text-gray-400 text-sm">📊 Нет данных для отображения.</p>
        <p className="text-gray-500 text-xs mt-2">Запустите обучение для просмотра метрик.</p>
      </div>
    );
  }

  // Данные для миниатюр - последние 20 эпизодов
  const miniatureMetrics = metrics.slice(-20);
  
  // Функция для получения данных в зависимости от режима
  const getDataForChart = (chartType: string, isFullscreen: boolean) => {
    const displayMetrics = isFullscreen ? metrics : miniatureMetrics;
    const labels = displayMetrics.map(m => m.episode);
    
    switch(chartType) {
      case 'reward':
        return {
          labels,
          datasets: [{
            label: 'Награда',
            data: displayMetrics.map(m => m.reward),
            borderColor: 'rgb(75, 192, 192)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)',
            tension: 0.1,
          }],
        };
      case 'lifts':
        return {
          labels,
          datasets: [{
            label: 'Подъемы',
            data: displayMetrics.map(m => m.lifts),
            borderColor: 'rgb(255, 99, 132)',
            backgroundColor: 'rgba(255, 99, 132, 0.2)',
            tension: 0.1,
          }],
        };
      case 'dispersion':
        return {
          labels,
          datasets: [{
            label: 'Дисперсия',
            data: displayMetrics.map(m => m.dispersion),
            borderColor: 'rgb(54, 162, 235)',
            backgroundColor: 'rgba(54, 162, 235, 0.2)',
            tension: 0.1,
          }],
        };
      case 'steps':
        return {
          labels,
          datasets: [{
            label: 'Шаги',
            data: displayMetrics.map(m => m.steps),
            borderColor: 'rgb(255, 205, 86)',
            backgroundColor: 'rgba(255, 205, 86, 0.2)',
            tension: 0.1,
          }],
        };
      default:
        return { labels: [], datasets: [] };
    }
  };

  // Базовые опции для миниатюр
  const miniatureOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      intersect: false,
      mode: 'index',
    },
    plugins: {
      legend: { 
        display: false
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#fff',
        bodyColor: '#fff',
      }
    },
    scales: {
      x: { 
        display: false,
        grid: { display: false }
      },
      y: { 
        display: false,
        grid: { display: false }
      },
    },
    elements: {
      point: {
        radius: 0,
        hoverRadius: 2,
      },
    },
  };

  // Расширенные опции для полноэкранного режима
  const fullscreenOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      intersect: false,
      mode: 'index',
    },
    plugins: {
      legend: { 
        display: true,
        labels: { 
          color: '#fff',
          font: { size: 14 }
        }
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        titleColor: '#fff',
        bodyColor: '#fff',
      },
      zoom: {
        limits: {
          x: { min: 'original', max: 'original' },
          y: { min: 'original', max: 'original' }
        },
        pan: {
          enabled: true,
          mode: 'xy',
          modifierKey: undefined, // Панорамирование левой кнопкой мыши
        },
        zoom: {
          wheel: {
            enabled: true,
            modifierKey: undefined, // Зум колесиком мыши
          },
          drag: {
            enabled: false, // Отключаем zoom drag
          },
          pinch: {
            enabled: true
          },
          mode: 'xy',
        }
      }
    },
    scales: {
      x: { 
        title: {
          display: true,
          text: 'Эпизод',
          color: '#fff',
          font: { size: 14, weight: 'bold' }
        },
        ticks: { 
          color: '#ccc',
          font: { size: 12 }
        },
        grid: { 
          color: 'rgba(255,255,255,0.1)'
        }
      },
      y: { 
        title: {
          display: true,
          text: 'Значение',
          color: '#fff',
          font: { size: 14, weight: 'bold' }
        },
        ticks: { 
          color: '#ccc',
          font: { size: 12 }
        },
        grid: { 
          color: 'rgba(255,255,255,0.1)'
        }
      },
    },
    elements: {
      point: {
        radius: 1,
        hoverRadius: 4,
      },
    },
  };

  // Функция для сброса зума
  const handleReset = () => {
    const chart = chartRef.current;
    if (chart) {
      chart.resetZoom();
    }
  };

  // Полноэкранный график
  const FullscreenChart = () => {
    if (!expandedChart) return null;

    const chartData = getDataForChart(expandedChart, true);
    const chartTitle = {
      reward: 'Награда по эпизодам',
      lifts: 'Подъемы по эпизодам',
      dispersion: 'Дисперсия по эпизодам',
      steps: 'Шаги по эпизодам'
    }[expandedChart] || '';

    return createPortal(
      <div className="fixed inset-0 bg-black bg-opacity-95 z-50 flex flex-col">
        {/* Заголовок */}
        <div className="flex justify-between items-center p-4 border-b border-gray-700">
          <div>
            <h2 className="text-xl font-bold text-white">{chartTitle}</h2>
            <p className="text-sm text-gray-400">
              Эпизоды: {metrics.length > 0 ? metrics[0].episode : 0} - {metrics.length > 0 ? metrics[metrics.length - 1].episode : 0} 
              ({metrics.length} эпизодов)
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={handleReset}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-sm"
            >
              🔄 Сбросить зум
            </button>
            <button
              onClick={() => setExpandedChart(null)}
              className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white rounded text-sm"
            >
              ✕ Закрыть
            </button>
          </div>
        </div>

        {/* График */}
        <div className="flex-1 p-4">
          <Line 
            ref={chartRef}
            data={chartData} 
            options={fullscreenOptions}
          />
        </div>

        {/* Подсказки */}
        <div className="p-4 border-t border-gray-700">
          <div className="text-xs text-gray-400 flex flex-wrap gap-4">
            <span>🖱️ Прокрутка: Зажать ЛКМ и тащить</span>
            <span>🎯 Зум: Колесико мыши (40% - 250%)</span>
            <span>⚡ Сброс: Кнопка "Сбросить зум"</span>
            <span>🚪 Закрыть: ESC или кнопка "Закрыть"</span>
          </div>
        </div>
      </div>,
      document.body
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg relative group">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h4 className="text-sm font-semibold text-cyan-300">📈 Награда</h4>
              <p className="text-xs text-gray-400">Тренд: {miniatureMetrics.length > 5 ? 
                (miniatureMetrics[miniatureMetrics.length-1]?.reward > miniatureMetrics[miniatureMetrics.length-6]?.reward ? '↗️ Растет' : '↘️ Падает') : 
                '📊 Накапливаем данные'}
              </p>
            </div>
            <button
              onClick={() => setExpandedChart('reward')}
              className="opacity-0 group-hover:opacity-100 transition-opacity bg-cyan-600 hover:bg-cyan-700 text-white px-3 py-1 rounded text-xs font-semibold"
              title="Увеличить график"
            >
              🔍 Увеличить
            </button>
          </div>
          <div className="h-32">
            <Line data={getDataForChart('reward', false)} options={miniatureOptions} />
          </div>
          <div className="mt-1 text-xs text-gray-500">
            💡 В RL награда может колебаться - это нормально! Важен долгосрочный тренд.
          </div>
        </div>
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg relative group">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h4 className="text-sm font-semibold text-red-300">🔄 Подъемы</h4>
            </div>
            <button
              onClick={() => setExpandedChart('lifts')}
              className="opacity-0 group-hover:opacity-100 transition-opacity bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-xs font-semibold"
            >
              🔍 Увеличить
            </button>
          </div>
          <div className="h-32">
            <Line data={getDataForChart('lifts', false)} options={miniatureOptions} />
          </div>
        </div>
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg relative group">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h4 className="text-sm font-semibold text-blue-300">📊 Дисперсия</h4>
            </div>
            <button
              onClick={() => setExpandedChart('dispersion')}
              className="opacity-0 group-hover:opacity-100 transition-opacity bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-xs font-semibold"
            >
              🔍 Увеличить
            </button>
          </div>
          <div className="h-32">
            <Line data={getDataForChart('dispersion', false)} options={miniatureOptions} />
          </div>
        </div>
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg relative group">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h4 className="text-sm font-semibold text-yellow-300">👣 Шаги</h4>
            </div>
            <button
              onClick={() => setExpandedChart('steps')}
              className="opacity-0 group-hover:opacity-100 transition-opacity bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1 rounded text-xs font-semibold"
            >
              🔍 Увеличить
            </button>
          </div>
          <div className="h-32">
            <Line data={getDataForChart('steps', false)} options={miniatureOptions} />
          </div>
        </div>
      </div>

      <FullscreenChart />
    </div>
  );
};

export default TrainMonitor;