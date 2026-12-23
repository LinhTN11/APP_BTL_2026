import React from 'react';
import { ChatCircleDots, Heart, ShieldCheck, User, X } from 'phosphor-react-native';
import type { IconProps } from './types';

export function HeartIcon({ size = 20, color = '#FE3C72', filled = false }: IconProps) {
  return <Heart size={size} color={color} weight={filled ? 'fill' : 'bold'} />;
}

export function CloseIcon({ size = 20, color = '#1D1E25' }: IconProps) {
  return <X size={size} color={color} weight="bold" />;
}

export function ChatIcon({ size = 20, color = '#1D1E25', filled = false }: IconProps) {
  return (
    <ChatCircleDots size={size} color={color} weight={filled ? 'fill' : 'bold'} />
  );
}

export function UserIcon({ size = 20, color = '#1D1E25', filled = false }: IconProps) {
  return <User size={size} color={color} weight={filled ? 'fill' : 'bold'} />;
}

export function ShieldIcon({ size = 20, color = '#1D1E25', filled = false }: IconProps) {
  return (
    <ShieldCheck size={size} color={color} weight={filled ? 'fill' : 'bold'} />
  );
}
