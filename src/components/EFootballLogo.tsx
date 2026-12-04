import React from 'react';
import emblemLogo from '../assets/etournament-emblem.webp';
import headerLogo from '../assets/etournament-header.webp';

interface EFootballLogoProps {
  className?: string;
  size?: number;
  alt?: string;
  priority?: boolean;
}

/**
 * Standalone transparent eTournament Hub emblem icon (compressed WebP with full alpha).
 */
export const EFootballLogo: React.FC<EFootballLogoProps> = ({
  className = 'h-6 w-6',
  size,
  alt = 'eTournament Hub emblem',
  priority = false,
}) => (
  <img
    src={emblemLogo}
    alt={alt}
    width={size ?? 256}
    height={size ?? 256}
    loading={priority ? 'eager' : 'lazy'}
    decoding={priority ? 'sync' : 'async'}
    fetchPriority={priority ? 'high' : 'auto'}
    draggable={false}
    className={`object-contain select-none ${className}`}
  />
);

/**
 * Full transparent eTournament HUB | COMPETE · CONNECT · WIN header lockup (compressed WebP).
 */
export const ETournamentHeaderLogo: React.FC<EFootballLogoProps> = ({
  className = 'h-10 w-auto',
  alt = 'eTournament Hub — Compete, Connect, Win',
  priority = false,
}) => (
  <img
    src={headerLogo}
    alt={alt}
    width={1095}
    height={306}
    loading={priority ? 'eager' : 'lazy'}
    decoding={priority ? 'sync' : 'async'}
    fetchPriority={priority ? 'high' : 'auto'}
    draggable={false}
    className={`object-contain select-none ${className}`}
  />
);

export default EFootballLogo;
