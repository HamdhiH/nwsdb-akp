import React from 'react';

interface WaterDropLoaderProps {
  variant?: 'full' | 'inline';
  label?: string;
  className?: string;
}

/**
 * Water-utility themed loading indicator with a falling droplet and concentric water ripples.
 */
export const WaterDropLoader: React.FC<WaterDropLoaderProps> = ({
  variant = 'full',
  label = 'Loading',
  className = '',
}) => {
  if (variant === 'inline') {
    return (
      <span
        role="status"
        aria-label={label}
        className={`inline-flex items-center justify-center ${className}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 overflow-visible"
          fill="none"
        >
          <ellipse
            cx="12"
            cy="19"
            rx="6"
            ry="2.2"
            stroke="currentColor"
            strokeWidth="1.6"
            className="nwsdb-ripple-inline"
          />
          <path
            d="M12 2.5C12 2.5 8 7.4 8 10.2C8 12.4 9.8 14.2 12 14.2C14.2 14.2 16 12.4 16 10.2C16 7.4 12 2.5 12 2.5Z"
            fill="currentColor"
            className="nwsdb-drop-inline"
          />
        </svg>
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-label={label}
      className={`flex items-center justify-center ${className}`}
    >
      <svg
        viewBox="0 0 80 80"
        className="h-20 w-20 overflow-visible"
        fill="none"
      >
        <defs>
          <linearGradient id="nwsdbDropGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="55%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0d9488" />
          </linearGradient>
        </defs>

        {/* Subtle water surface reflection */}
        <ellipse
          cx="40"
          cy="60"
          rx="22"
          ry="5.5"
          className="fill-sky-500/10 dark:fill-sky-400/15"
        />

        {/* Concentric expanding ripples on droplet impact */}
        <ellipse
          cx="40"
          cy="60"
          rx="10"
          ry="3.2"
          stroke="#0284c7"
          strokeWidth="2"
          className="nwsdb-ripple-inner dark:stroke-sky-400"
        />
        <ellipse
          cx="40"
          cy="60"
          rx="18"
          ry="5.4"
          stroke="#0d9488"
          strokeWidth="1.6"
          className="nwsdb-ripple-outer dark:stroke-teal-400"
        />

        {/* Twin micro-splash droplets */}
        <circle
          cx="33"
          cy="55"
          r="1.7"
          fill="#38bdf8"
          className="nwsdb-splash-left"
        />
        <circle
          cx="47"
          cy="55"
          r="1.7"
          fill="#2dd4bf"
          className="nwsdb-splash-right"
        />

        {/* Falling glossy water droplet */}
        <g className="nwsdb-drop-main">
          <path
            d="M40 12C40 12 31 23.8 31 30.2C31 35.2 35 39.2 40 39.2C45 39.2 49 35.2 49 30.2C49 23.8 40 12 40 12Z"
            fill="url(#nwsdbDropGrad)"
          />
          <path
            d="M36.3 25.8C35.2 27.9 35.1 30.4 36.1 32.3"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
};
