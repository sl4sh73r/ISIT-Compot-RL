import React from 'react';
import { motion } from 'framer-motion';

interface GameViewProps {
  glasses: number[];
  onGlassClick?: (index: number) => void;
  selectedSource?: number | null;
  selectedTarget?: number | null;
}

const GameView: React.FC<GameViewProps> = ({ glasses, onGlassClick, selectedSource, selectedTarget }) => {
  const capacity = 100; // Максимальная емкость стакана
  const targetLevel = 20; // Целевой уровень (100 / 5 стаканов = 20)
  const glassWidth = 80;
  const glassHeight = 160;

  return (
    <div className="flex justify-center items-center mb-8 gap-6">
      {glasses.map((level, index) => {
        const isSelectedSource = selectedSource === index;
        const isSelectedTarget = selectedTarget === index;
        const fillHeight = (level / capacity) * (glassHeight - 20);
        const fillPercent = (level / targetLevel) * 100;

        return (
          <motion.div
            key={index}
            className="relative cursor-pointer"
            onClick={() => onGlassClick?.(index)}
            whileHover={{ scale: 1.05 }}
            animate={{
              y: isSelectedSource || isSelectedTarget ? -15 : 0,
              scale: isSelectedSource || isSelectedTarget ? 1.08 : 1,
            }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          >
            {/* Glass container */}
            <svg width={glassWidth + 20} height={glassHeight + 40} style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }}>
              <defs>
                {/* Glass gradient */}
                <linearGradient id={`glassGrad${index}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.4)" />
                  <stop offset="50%" stopColor="rgba(255,255,255,0.1)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.3)" />
                </linearGradient>
                
                {/* Radial gradient for 3D liquid effect */}
                <radialGradient id={`liquidRadial${index}`} cx="30%" cy="30%">
                  <stop offset="0%" stopColor="#A7FFEB">
                    <animate attributeName="stop-color" values="#A7FFEB;#64FFDA;#1DE9B6;#00BFA5;#64FFDA;#A7FFEB" dur="4s" repeatCount="indefinite" />
                  </stop>
                  <stop offset="50%" stopColor="#26C6DA">
                    <animate attributeName="stop-color" values="#26C6DA;#00BCD4;#0097A7;#00838F;#00BCD4;#26C6DA" dur="4s" repeatCount="indefinite" />
                  </stop>
                  <stop offset="100%" stopColor="#0277BD">
                    <animate attributeName="stop-color" values="#0277BD;#01579B;#004D40;#006064;#01579B;#0277BD" dur="4s" repeatCount="indefinite" />
                  </stop>
                </radialGradient>

                {/* Shine effect */}
                <linearGradient id={`shine${index}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.8)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>

                {/* Bubble pattern */}
                <filter id={`bubbles${index}`}>
                  <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed={index}>
                    <animate attributeName="baseFrequency" values="0.02;0.03;0.02" dur="5s" repeatCount="indefinite" />
                  </feTurbulence>
                  <feDisplacementMap in="SourceGraphic" scale="5" />
                </filter>
              </defs>

              {/* Glass back wall (behind liquid) */}
              <rect 
                x={15} 
                y={20} 
                width={glassWidth - 10} 
                height={glassHeight - 15} 
                fill="url(#glassGrad${index})" 
                stroke="none"
                rx={8}
                opacity={0.3}
              />

              {/* Liquid */}
              {fillHeight > 0 && (
                <>
                  {/* Liquid body with 3D radial gradient - NO RECT! */}
                  {/* Using only ellipses and bottom shape for proper rendering */}
                  
                  {/* Liquid bottom ellipse */}
                  <motion.ellipse
                    cx={glassWidth / 2 + 10}
                    cy={glassHeight + 5}
                    rx={glassWidth / 2 - 8}
                    ry={5}
                    fill={`url(#liquidRadial${index})`}
                    opacity={0.85}
                    initial={false}
                    transition={{ duration: 0.8, ease: "easeInOut" }}
                  />
                  
                  {/* Liquid body using path instead of rect for smooth shape */}
                  <motion.path
                    d={`
                      M ${17} ${glassHeight + 5 - fillHeight}
                      Q ${17} ${glassHeight + 5 - fillHeight + 5}, ${17} ${glassHeight + 5}
                      L ${17} ${glassHeight + 5}
                      L ${glassWidth + 3} ${glassHeight + 5}
                      L ${glassWidth + 3} ${glassHeight + 5 - fillHeight}
                      Q ${glassWidth + 3} ${glassHeight + 5 - fillHeight + 5}, ${glassWidth + 3} ${glassHeight + 5 - fillHeight}
                      Z
                    `}
                    fill={`url(#liquidRadial${index})`}
                    filter={`url(#bubbles${index})`}
                    initial={false}
                    animate={{ 
                      opacity: 0.88,
                      d: `
                        M ${17} ${glassHeight + 5 - fillHeight}
                        Q ${17} ${glassHeight + 5 - fillHeight + 5}, ${17} ${glassHeight + 5}
                        L ${17} ${glassHeight + 5}
                        L ${glassWidth + 3} ${glassHeight + 5}
                        L ${glassWidth + 3} ${glassHeight + 5 - fillHeight}
                        Q ${glassWidth + 3} ${glassHeight + 5 - fillHeight + 5}, ${glassWidth + 3} ${glassHeight + 5 - fillHeight}
                        Z
                      `
                    }}
                    transition={{ duration: 0.8, ease: "easeInOut" }}
                  />

                  {/* Liquid top ellipse with wave animation */}
                  <motion.ellipse
                    cx={glassWidth / 2 + 10}
                    cy={glassHeight + 10 - fillHeight}
                    rx={glassWidth / 2 - 8}
                    ry={6}
                    fill={`url(#liquidRadial${index})`}
                    initial={false}
                    animate={{
                      cy: glassHeight + 10 - fillHeight,
                      ry: [6, 7, 5.5, 6.5, 6],
                      rx: [glassWidth / 2 - 8, glassWidth / 2 - 7, glassWidth / 2 - 9, glassWidth / 2 - 7.5, glassWidth / 2 - 8],
                    }}
                    transition={{
                      cy: { duration: 0.8, ease: "easeInOut" },
                      ry: { duration: 3, repeat: Infinity, ease: "easeInOut" },
                      rx: { duration: 3, repeat: Infinity, ease: "easeInOut" },
                    }}
                    opacity={0.95}
                  />

                  {/* Bubbles layer */}
                  {[...Array(Math.min(5, Math.floor(fillHeight / 20)))].map((_, i) => (
                    <motion.circle
                      key={i}
                      cx={25 + i * 10 + (i % 2) * 10}
                      cy={glassHeight + 5 - fillHeight * 0.2}
                      r={1.5 + (i % 3)}
                      fill="rgba(255,255,255,0.6)"
                      animate={{
                        cy: [
                          glassHeight + 5 - fillHeight * 0.2,
                          glassHeight + 5 - fillHeight + 10,
                        ],
                        opacity: [0.6, 0],
                      }}
                      transition={{
                        duration: 2.5 + i * 0.4,
                        repeat: Infinity,
                        ease: "linear",
                        delay: i * 0.4,
                      }}
                    />
                  ))}

                  {/* Main shine effect on liquid */}
                  <ellipse
                    cx={30}
                    cy={glassHeight + 5 - fillHeight * 0.5}
                    rx={12}
                    ry={fillHeight * 0.2}
                    fill="url(#shine${index})"
                    opacity={0.6}
                  />

                  {/* Secondary shine */}
                  <motion.ellipse
                    cx={glassWidth / 2 + 10}
                    cy={glassHeight + 5 - fillHeight * 0.7}
                    rx={6}
                    ry={fillHeight * 0.1}
                    fill="rgba(255,255,255,0.4)"
                    animate={{
                      opacity: [0.4, 0.6, 0.4],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                </>
              )}

              {/* Glass front walls (over liquid) */}
              <rect 
                x={15} 
                y={20} 
                width={glassWidth - 10} 
                height={glassHeight - 15} 
                fill="none"
                stroke="#B3E5FC" 
                strokeWidth={2.5} 
                rx={8}
              />
              
              {/* Glass base (bottom ellipse) */}
              <ellipse 
                cx={glassWidth / 2 + 10} 
                cy={glassHeight + 5} 
                rx={glassWidth / 2 - 5} 
                ry={8} 
                fill="url(#glassGrad${index})" 
                stroke="#B3E5FC" 
                strokeWidth={2.5}
              />

              {/* Glass top (upper ellipse) */}
              <ellipse 
                cx={glassWidth / 2 + 10} 
                cy={20} 
                rx={glassWidth / 2 - 5} 
                ry={8} 
                fill="url(#glassGrad${index})" 
                stroke="#B3E5FC" 
                strokeWidth={2.5}
              />

              {/* Glass shine effect on front */}
              <ellipse
                cx={28}
                cy={45}
                rx={10}
                ry={25}
                fill="rgba(255,255,255,0.35)"
                opacity={0.7}
              />
            </svg>

            {/* Info display */}
            <div className="text-center mt-2">
              <div className="text-lg font-bold text-white" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
                {level.toFixed(1)} / {targetLevel}
              </div>
              <div className="text-xs text-gray-300">(макс: {capacity}, {fillPercent.toFixed(0)}%)</div>
              {isSelectedSource && (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-xs font-semibold text-yellow-300 mt-1"
                  style={{ textShadow: '0 0 8px rgba(255,193,7,0.8)' }}
                >
                  ⬆ ИСТОЧНИК
                </motion.div>
              )}
              {isSelectedTarget && (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-xs font-semibold text-green-300 mt-1"
                  style={{ textShadow: '0 0 8px rgba(76,175,80,0.8)' }}
                >
                  ⬇ ЦЕЛЬ
                </motion.div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};

export default GameView;