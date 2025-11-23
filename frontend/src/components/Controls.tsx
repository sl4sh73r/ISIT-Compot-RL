import React, { useState } from 'react';

interface ControlsProps {
  onStep: (action: number) => void;
  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
  onResetModel: () => void;
  onGlassClick: (index: number) => void;
  selectedSource: number | null;
  selectedTarget: number | null;
  glasses: number[];
}

const Controls: React.FC<ControlsProps> = ({ onStep, onStart, onStop, onReset, onResetModel, onGlassClick, selectedSource, selectedTarget, glasses }) => {
  const capacity = 100;
  const pourTypes = ['Всё', 'Половину', 'До цели', 'Излишек'];
  const [pourType, setPourType] = useState(0);

  const handlePour = () => {
    if (selectedSource !== null && selectedTarget !== null && selectedSource !== selectedTarget) {
      // Encode action: source * (5*4) + target * 4 + pourType
      const action = selectedSource * (5 * 4) + selectedTarget * 4 + pourType;
      onStep(action);
    }
  };

  const handleRandomAction = () => {
    const randomAction = Math.floor(Math.random() * (5 * 5 * 4));
    onStep(randomAction);
  };

  return (
    <div className="mt-4 p-5 bg-gradient-to-br from-gray-700 to-gray-800 rounded-lg border border-blue-400 border-opacity-40 shadow-lg">
      <h3 className="text-xl font-bold mb-3 text-blue-300">⚙️ Панель управления</h3>
      
      <div className="mb-4 p-3 bg-gray-900 bg-opacity-50 rounded border border-gray-600">
        <p className="text-xs text-gray-400 mb-2">💡 Выберите источник и цель, кликнув на стаканы выше</p>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-yellow-300">⬆ Источник:</span>
            <span className="font-semibold">{selectedSource !== null ? `Стакан ${selectedSource + 1} (${glasses[selectedSource].toFixed(1)} ед.)` : '—'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-green-300">⬇ Цель:</span>
            <span className="font-semibold">{selectedTarget !== null ? `Стакан ${selectedTarget + 1} (${glasses[selectedTarget].toFixed(1)} ед.)` : '—'}</span>
          </div>
        </div>
      </div>
      
      <div className="mb-4 flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-300">Тип переливания:</label>
        <div className="grid grid-cols-2 gap-2">
          {pourTypes.map((type, index) => (
            <button
              key={index}
              onClick={() => setPourType(index)}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition-all ${
                pourType === index
                  ? 'bg-gradient-to-r from-purple-600 to-purple-500 text-white shadow-lg'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-1">
          {pourType === 0 && '💧 Перелить весь объем из источника'}
          {pourType === 1 && '🔄 Перелить половину из источника'}
          {pourType === 2 && '🎯 Долить цель до 20 единиц'}
          {pourType === 3 && '📤 Перелить излишек (всё что >20)'}
        </p>
      </div>
      
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={handlePour}
          disabled={selectedSource === null || selectedTarget === null || selectedSource === selectedTarget}
          className="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-semibold px-4 py-3 rounded-lg shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:from-blue-600"
        >
          💧 Перелить
        </button>
        <button 
          onClick={handleRandomAction} 
          className="bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 text-white font-semibold px-4 py-3 rounded-lg shadow-lg transition-all"
        >
          🎲 Случайно
        </button>
        <button 
          onClick={onReset} 
          className="bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 text-white font-semibold px-4 py-3 rounded-lg shadow-lg transition-all"
        >
          🔄 Сброс
        </button>
        <button 
          onClick={onStart} 
          className="bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 text-white font-semibold px-4 py-3 rounded-lg shadow-lg transition-all"
        >
          ▶️ Обучение
        </button>
        <button 
          onClick={onStop} 
          className="bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-semibold px-4 py-3 rounded-lg shadow-lg transition-all"
        >
          ⏹️ Стоп
        </button>
        <button 
          onClick={onResetModel} 
          className="bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-500 hover:to-orange-400 text-white font-semibold px-4 py-3 rounded-lg shadow-lg transition-all"
          title="Удалить модель и начать обучение с нуля"
        >
          🗑️ Сброс модели
        </button>
      </div>
    </div>
  );
};

export default Controls;