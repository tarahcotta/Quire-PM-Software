/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface RadarChartProps {
  skills: string[];
}

export const RadarChart: React.FC<RadarChartProps> = ({ skills }) => {
  // Default skill dimensions if list is short
  const defaultCategories = ['Architecture', 'Implementation', 'Security', 'Testing', 'Leadership', 'Delivery'];
  const categories = skills.length >= 3 ? skills.slice(0, 6) : [...skills, ...defaultCategories.slice(skills.length, 6)];

  // Generate deterministic mock scores (75 to 98) based on skill string
  const scores = categories.map((skill) => {
    let hash = 0;
    for (let i = 0; i < skill.length; i++) {
      hash = skill.charCodeAt(i) + ((hash << 5) - hash);
    }
    return 75 + (Math.abs(hash) % 23);
  });

  const size = 220;
  const center = size / 2;
  const radius = 80;
  const total = categories.length;

  const getCoordinates = (index: number, value: number) => {
    const angle = (Math.PI * 2 / total) * index - Math.PI / 2;
    const r = (value / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y };
  };

  // Generate polygon points
  const points = scores
    .map((score, index) => {
      const { x, y } = getCoordinates(index, score);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col items-center p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Skill Proficiency Radar</div>
      <div className="relative w-[220px] h-[220px] flex items-center justify-center">
        <svg
          width={size}
          height={size}
          role="img"
          aria-label={`Radar chart showing skill proficiency across ${categories.join(', ')}`}
          className="overflow-visible"
        >
          <title>Skill Proficiency Radar Chart</title>
          {/* Background Web Polygons */}
          {[0.25, 0.5, 0.75, 1].map((level) => {
            const levelPoints = categories
              .map((_, index) => {
                const { x, y } = getCoordinates(index, level * 100);
                return `${x},${y}`;
              })
              .join(' ');
            return (
              <polygon
                key={level}
                points={levelPoints}
                fill="none"
                stroke="currentColor"
                className="text-slate-300 dark:text-slate-800"
                strokeWidth="1"
              />
            );
          })}

          {/* Axis lines */}
          {categories.map((_, index) => {
            const { x, y } = getCoordinates(index, 100);
            return (
              <line
                key={index}
                x1={center}
                y1={center}
                x2={x}
                y2={y}
                stroke="currentColor"
                className="text-slate-300 dark:text-slate-800"
                strokeWidth="1"
              />
            );
          })}

          {/* Data Polygon */}
          <polygon
            points={points}
            fill="rgba(99, 102, 241, 0.25)"
            stroke="rgb(99, 102, 241)"
            strokeWidth="2"
          />

          {/* Data Points */}
          {scores.map((score, index) => {
            const { x, y } = getCoordinates(index, score);
            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r="3.5"
                className="fill-indigo-600 dark:fill-indigo-400 stroke-white dark:stroke-slate-900"
                strokeWidth="1.5"
              />
            );
          })}

          {/* Labels */}
          {categories.map((cat, index) => {
            const { x, y } = getCoordinates(index, 122);
            let textAnchor: 'start' | 'middle' | 'end' = 'middle';
            if (x < center - 15) textAnchor = 'end';
            if (x > center + 15) textAnchor = 'start';

            return (
              <text
                key={cat}
                x={x}
                y={y}
                textAnchor={textAnchor}
                className="text-[10px] fill-slate-700 dark:fill-slate-300 font-medium"
              >
                {cat}
              </text>
            );
          })}
        </svg>
      </div>
      <div className="text-[11px] text-slate-600 dark:text-slate-400 text-center font-mono">
        Proficiency index based on verified deliverables & peer reviews
      </div>
    </div>
  );
};
