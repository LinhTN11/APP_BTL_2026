import React from 'react';
import {
  ArrowLeft,
  ArrowsClockwise,
  ArrowUpRight,
  Backspace,
  CalendarBlank,
  CaretRight,
  Cat,
  Clock,
  DotsThreeOutline,
  EyeSlash,
  Flag,
  ForkKnife,
  GameController,
  GlobeHemisphereWest,
  Heart,
  Image as PhosphorImage,
  Images,
  LinkSimple,
  MagnifyingGlass,
  MapPin,
  PaperPlaneRight,
  PlusCircle,
  Prohibit,
  ShieldCheck,
  ShieldWarning,
  Smiley,
  Sparkle,
  Star,
  Sticker,
  User,
  UserMinus,
  X,
} from 'phosphor-react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

export function ArrowLeftIcon({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <ArrowLeft size={size} color={color} weight="bold" />;
}

export function EllipsisIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <DotsThreeOutline size={size} color={color} weight="fill" />;
}

export function ChevronRightIcon({
  size = 16,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <CaretRight size={size} color={color} weight="bold" />;
}

export function CalendarIcon({
  size = 17,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <CalendarBlank size={size} color={color} weight="fill" />;
}

export function SparkIcon({
  size = 17,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Sparkle size={size} color={color} weight="fill" />;
}

export function ChatShieldIcon({
  size = 17,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <ShieldCheck size={size} color={color} weight="fill" />;
}

export function CloseIcon({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <X size={size} color={color} weight="bold" />;
}

export function SearchIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <MagnifyingGlass size={size} color={color} weight="bold" />;
}

export function UserIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <User size={size} color={color} weight="fill" />;
}

export function MapPinIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <MapPin size={size} color={color} weight="fill" />;
}

export function RefreshIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <ArrowsClockwise size={size} color={color} weight="bold" />;
}

export function LinkIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <LinkSimple size={size} color={color} weight="bold" />;
}

export function GlobeIcon({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <GlobeHemisphereWest size={size} color={color} weight="fill" />;
}

export function ShieldAlertIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <ShieldWarning size={size} color={color} weight="fill" />;
}

export function FlagIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Flag size={size} color={color} weight="fill" />;
}

export function BanIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Prohibit size={size} color={color} weight="bold" />;
}

export function UnmatchIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <UserMinus size={size} color={color} weight="fill" />;
}

export function EyeOffIcon({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <EyeSlash size={size} color={color} weight="fill" />;
}

export function GamepadIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <GameController size={size} color={color} weight="fill" />;
}

export function ExternalLinkIcon({
  size = 18,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <ArrowUpRight size={size} color={color} weight="bold" />;
}

export function GalleryIcon({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Images size={size} color={color} weight="fill" />;
}

/** Solid circular plus icon (plump rounded Phosphor style). */
export function PlusCircleIcon({
  size = 24,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <PlusCircle size={size} color={color} weight="fill" />;
}

/** Solid photo frame icon. */
export function PhotoIcon({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <PhosphorImage size={size} color={color} weight="fill" />;
}

/** Solid rounded smiley icon. */
export function StickerIcon({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Smiley size={size} color={color} weight="fill" />;
}

/** Solid Messenger-style paper-plane send icon. */
export function SendPlaneIcon({
  size = 32,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <PaperPlaneRight size={size} color={color} weight="fill" />;
}

export function StarIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
  filled?: boolean;
}) {
  return <Star size={size} color={color} weight="fill" />;
}

export function SmileIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Smiley size={size} color={color} weight="fill" />;
}

export function StickerTabIcon({
  size = 20,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Sticker size={size} color={color} weight="fill" />;
}

export function ClockIcon({
  size = 19,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Clock size={size} color={color} weight="fill" />;
}

export function HeartIcon({
  size = 19,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Heart size={size} color={color} weight="fill" />;
}

export function CatIcon({
  size = 19,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <Cat size={size} color={color} weight="fill" />;
}

export function UtensilsIcon({
  size = 19,
  color,
}: {
  size?: number;
  color: string;
}) {
  return <ForkKnife size={size} color={color} weight="fill" />;
}

export function BackspaceIcon({
  size = 21,
  color,
}: {
  size?: number;
  color: string;
  cutoutColor?: string;
}) {
  return <Backspace size={size} color={color} weight="fill" />;
}

export function GifBadgeIcon({
  width = 32,
  height = 21,
  color,
  textColor = '#0F1115',
}: {
  width?: number;
  height?: number;
  color: string;
  textColor?: string;
  filled?: boolean;
}) {
  return (
    <Svg width={width} height={height} viewBox="0 0 34 22" fill="none">
      <Rect x="0.5" y="1" width="33" height="20" rx="7" fill={color} />
      <SvgText
        x="17"
        y="15"
        textAnchor="middle"
        fontSize="10.8"
        fontWeight="900"
        fill={textColor}
      >
        GIF
      </SvgText>
    </Svg>
  );
}
