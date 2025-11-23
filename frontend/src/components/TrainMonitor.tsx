import React from 'react';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

interface TrainMonitorProps {
  metrics: any[];
}

const TrainMonitor: React.FC<TrainMonitorProps> = ({ metrics }) => {
  if (metrics.length === 0) {
    return (
      <div className="text-center p-8">
        <p className="text-gray-400 text-sm">📊 Нет данных для отображения.</p>
        <p className="text-gray-500 text-xs mt-2">Запустите обучение для просмотра метрик.</p>
      </div>
    );
  }

  const labels = metrics.map(m => m.episode);

  const rewardData = {
    labels,
    datasets: [{
      label: 'Награда',
      data: metrics.map(m => m.reward),
      borderColor: 'rgb(75, 192, 192)',
      backgroundColor: 'rgba(75, 192, 192, 0.2)',
      tension: 0.1,
    }],
  };

  const liftsData = {
    labels,
    datasets: [{
      label: 'Подъемы',
      data: metrics.map(m => m.lifts),
      borderColor: 'rgb(255, 99, 132)',
      backgroundColor: 'rgba(255, 99, 132, 0.2)',
      tension: 0.1,
    }],
  };

  const dispersionData = {
    labels,
    datasets: [{
      label: 'Дисперсия',
      data: metrics.map(m => m.dispersion),
      borderColor: 'rgb(54, 162, 235)',
      backgroundColor: 'rgba(54, 162, 235, 0.2)',
      tension: 0.1,
    }],
  };

  const stepsData = {
    labels,
    datasets: [{
      label: 'Шаги',
      data: metrics.map(m => m.steps),
      borderColor: 'rgb(255, 205, 86)',
      backgroundColor: 'rgba(255, 205, 86, 0.2)',
      tension: 0.1,
    }],
  };

  const successRateData = {
    labels,
    datasets: [{
      label: 'Успех (%)',
      data: metrics.map(m => m.success ? 100 : 0),
      borderColor: 'rgb(153, 102, 255)',
      backgroundColor: 'rgba(153, 102, 255, 0.2)',
      tension: 0.1,
      stepped: true,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: { 
        ticks: { color: 'rgba(255,255,255,0.7)', font: { size: 10 } },
        grid: { color: 'rgba(255,255,255,0.1)' }
      },
      y: { 
        ticks: { color: 'rgba(255,255,255,0.7)', font: { size: 10 } },
        grid: { color: 'rgba(255,255,255,0.1)' }
      },
    },
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg">
          <h4 className="text-sm font-semibold mb-2 text-cyan-300">📈 Награда</h4>
          <div className="h-32">
            <Line data={rewardData} options={chartOptions} />
          </div>
        </div>
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg">
          <h4 className="text-sm font-semibold mb-2 text-red-300">🔄 Подъемы</h4>
          <div className="h-32">
            <Line data={liftsData} options={chartOptions} />
          </div>
        </div>
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg">
          <h4 className="text-sm font-semibold mb-2 text-blue-300">📊 Дисперсия</h4>
          <div className="h-32">
            <Line data={dispersionData} options={chartOptions} />
          </div>
        </div>
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg">
          <h4 className="text-sm font-semibold mb-2 text-yellow-300">👣 Шаги</h4>
          <div className="h-32">
            <Line data={stepsData} options={chartOptions} />
          </div>
        </div>
        <div className="bg-gray-900 bg-opacity-50 p-3 rounded-lg col-span-2">
          <h4 className="text-sm font-semibold mb-2 text-purple-300">✅ Успех</h4>
          <div className="h-32">
            <Line data={successRateData} options={chartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrainMonitor;