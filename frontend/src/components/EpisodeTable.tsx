import React from 'react';

interface EpisodeTableProps {
  metrics: any[];
}

const EpisodeTable: React.FC<EpisodeTableProps> = ({ metrics }) => {
  if (metrics.length === 0) {
    return (
      <div className="text-center p-6">
        <p className="text-gray-400 text-sm">📋 Нет данных об эпизодах.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm bg-gray-900 bg-opacity-50 rounded-lg overflow-hidden">
        <thead>
          <tr className="bg-blue-900 bg-opacity-50 text-blue-200">
            <th className="px-3 py-2 text-left">📍 Эпизод</th>
            <th className="px-3 py-2 text-left">🎁 Награда</th>
            <th className="px-3 py-2 text-left">🔄 Подъемы</th>
            <th className="px-3 py-2 text-left">📊 Дисперсия</th>
            <th className="px-3 py-2 text-left">👣 Шаги</th>
            <th className="px-3 py-2 text-left">✅ Успех</th>
          </tr>
        </thead>
        <tbody>
          {metrics.slice(-5).map((m, i) => (
            <tr key={i} className="border-t border-gray-700 hover:bg-gray-700 hover:bg-opacity-30 transition-colors">
              <td className="px-3 py-2 font-semibold text-cyan-300">{m.episode}</td>
              <td className="px-3 py-2">{m.reward?.toFixed(2) || 'N/A'}</td>
              <td className="px-3 py-2">{m.lifts?.toFixed(1) || 'N/A'}</td>
              <td className="px-3 py-2">{m.dispersion?.toFixed(2) || 'N/A'}</td>
              <td className="px-3 py-2">{m.steps?.toFixed(0) || 'N/A'}</td>
              <td className="px-3 py-2">
                {m.success ? <span className="text-green-400 font-bold">✓ Да</span> : <span className="text-red-400">✗ Нет</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default EpisodeTable;