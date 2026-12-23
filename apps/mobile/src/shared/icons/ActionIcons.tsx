import React from 'react';
import {
  CaretDown,
  CaretLeft,
  CaretRight,
  Check,
  Lock,
  MapPin,
  Plus,
  SlidersHorizontal,
  Sparkle,
} from 'phosphor-react-native';
import type { IconProps } from './types';

export function FilterIcon({ size = 18, color = '#1D1E25' }: IconProps) {
  return <SlidersHorizontal size={size} color={color} weight="bold" />;
}

export function PinIcon({ size = 18, color = '#C83C59' }: IconProps) {
  return <MapPin size={size} color={color} weight="fill" />;
}

export function LockIcon({ size = 18, color = '#1D1E25' }: IconProps) {
  return <Lock size={size} color={color} weight="fill" />;
}

export function CheckIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return <Check size={size} color={color} weight="bold" />;
}

export function PlusIcon({ size = 18, color = '#1D1E25' }: IconProps) {
  return <Plus size={size} color={color} weight="bold" />;
}

export function ChevronIcon({
  size = 16,
  color = '#6B7280',
  direction = 'right',
}: IconProps & { direction?: 'left' | 'right' | 'down' }) {
  if (direction === 'left') {
    return <CaretLeft size={size} color={color} weight="bold" />;
  }
  if (direction === 'down') {
    return <CaretDown size={size} color={color} weight="bold" />;
  }
  return <CaretRight size={size} color={color} weight="bold" />;
}

export function SparkleIcon({ size = 18, color = '#C83C59' }: IconProps) {
  return <Sparkle size={size} color={color} weight="fill" />;
}
