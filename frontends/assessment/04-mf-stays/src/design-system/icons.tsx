/**
 * Central icon map — Lucide only.
 * Stroke 1.75 · rounded · sizes 16 | 18 | 20 | 24
 * Import icons from here — do not import lucide-react elsewhere.
 */

import {
  Bath,
  BedDouble,
  Bell,
  BookOpen,
  Box,
  Briefcase,
  BadgeCheck,
  Brush,
  Building,
  Building2,
  Cake,
  CalendarCheck,
  CalendarDays,
  Camera,
  Car,
  Castle,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  CircleHelp,
  Check,
  ClipboardList,
  Clock,
  Coffee,
  Coins,
  Compass,
  Droplet,
  Droplets,
  Dumbbell,
  Ellipsis,
  Eye,
  Fence,
  Filter,
  Flame,
  Flower2,
  Gem,
  Globe,
  GraduationCap,
  Grid3x3,
  Hammer,
  Heart,
  HeartHandshake,
  HeartPulse,
  Home,
  HousePlus,
  Image as ImageIcon,
  KeyRound,
  Landmark,
  Languages,
  LayoutGrid,
  LandPlot,
  Lightbulb,
  List,
  LogOut,
  Luggage,
  MapPin,
  Map as MapIcon,
  Maximize2,
  Menu,
  MessageCircle,
  Minus,
  Mountain,
  Music,
  Palette,
  PartyPopper,
  PawPrint,
  Plane,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  Ship,
  Shirt,
  ShoppingBag,
  Soup,
  Sparkles,
  SprayCan,
  Star,
  Sun,
  Tag,
  Tent,
  Trash2,
  TreePalm,
  TreePine,
  Trees,
  Truck,
  Tv,
  Umbrella,
  Upload,
  User,
  Users,
  UtensilsCrossed,
  Warehouse,
  Waves,
  Wifi,
  Wind,
  Wine,
  Wrench,
  X,
  Zap,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import type { ComponentType } from 'react';

export const ICON_STROKE = 1.75;
export const ICON_SIZES = { sm: 16, md: 18, lg: 20, xl: 24 } as const;
export type IconSizeToken = keyof typeof ICON_SIZES;

export type IconProps = Omit<LucideProps, 'size' | 'strokeWidth'> & {
  size?: number | IconSizeToken;
  title?: string;
  /** Filled variant (wishlist heart, etc.) */
  filled?: boolean;
};

function resolveSize(size?: number | IconSizeToken): number {
  if (size == null) return ICON_SIZES.xl;
  if (typeof size === 'number') return size;
  return ICON_SIZES[size];
}

function createIcon(Icon: LucideIcon, displayName: string) {
  function Wrapped({ size, title, className, filled, fill, ...rest }: IconProps) {
    const px = resolveSize(size);
    return (
      <Icon
        size={px}
        strokeWidth={ICON_STROKE}
        absoluteStrokeWidth={false}
        className={className}
        aria-hidden={title ? undefined : true}
        aria-label={title}
        role={title ? 'img' : 'presentation'}
        fill={filled ? 'currentColor' : fill ?? 'none'}
        {...rest}
      />
    );
  }
  Wrapped.displayName = displayName;
  return Wrapped;
}

/** Magnifying glass with a fuller round lens (softer than Lucide Search). */
function SearchRoundIcon({ size, title, className, filled, fill, ...rest }: IconProps) {
  const px = resolveSize(size);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : fill ?? 'none'}
      stroke="currentColor"
      strokeWidth={ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? 'img' : 'presentation'}
      {...rest}
    >
      <circle cx="10.5" cy="10.5" r="7.25" />
      <path d="M16.15 16.15 21 21" />
    </svg>
  );
}
SearchRoundIcon.displayName = 'IconSearch';

/* —— UI chrome —— */
export const IconSearch = SearchRoundIcon;
export const IconMenu = createIcon(Menu, 'IconMenu');
export const IconUser = createIcon(User, 'IconUser');
export const IconUsers = createIcon(Users, 'IconUsers');
export const IconGlobe = createIcon(Globe, 'IconGlobe');
export const IconFilter = createIcon(Filter, 'IconFilter');
export const IconBell = createIcon(Bell, 'IconBell');
export const IconMessage = createIcon(MessageCircle, 'IconMessage');
export const IconChevronLeft = createIcon(ChevronLeft, 'IconChevronLeft');
export const IconChevronRight = createIcon(ChevronRight, 'IconChevronRight');
export const IconChevronDown = createIcon(ChevronDown, 'IconChevronDown');
export const IconChevronUp = createIcon(ChevronUp, 'IconChevronUp');
export const IconEllipsis = createIcon(Ellipsis, 'IconEllipsis');
export const IconTrash = createIcon(Trash2, 'IconTrash');
export const IconHeart = createIcon(Heart, 'IconHeart');
export const IconStar = createIcon(Star, 'IconStar');
export const IconMap = createIcon(MapIcon, 'IconMap');
export const IconMapPin = createIcon(MapPin, 'IconMapPin');
export const IconCalendarDays = createIcon(CalendarDays, 'IconCalendarDays');
export const IconBadgeCheck = createIcon(BadgeCheck, 'IconBadgeCheck');
export const IconCheck = createIcon(Check, 'IconCheck');
export const IconKey = createIcon(KeyRound, 'IconKey');
export const IconTag = createIcon(Tag, 'IconTag');
export const IconSpray = createIcon(SprayCan, 'IconSpray');
export const IconGrid = createIcon(LayoutGrid, 'IconGrid');
export const IconHome = createIcon(Home, 'IconHome');
export const IconMaximize2 = createIcon(Maximize2, 'IconMaximize2');
export const IconPlus = createIcon(Plus, 'IconPlus');
export const IconMinus = createIcon(Minus, 'IconMinus');
export const IconLuggage = createIcon(Luggage, 'IconLuggage');
export const IconSettings = createIcon(Settings, 'IconSettings');
export const IconLanguages = createIcon(Languages, 'IconLanguages');
export const IconCircleHelp = createIcon(CircleHelp, 'IconCircleHelp');
export const IconHousePlus = createIcon(HousePlus, 'IconHousePlus');
export const IconLogOut = createIcon(LogOut, 'IconLogOut');
export const IconUpload = createIcon(Upload, 'IconUpload');
export const IconX = createIcon(X, 'IconX');
export const IconWifi = createIcon(Wifi, 'IconWifi');
export const IconCar = createIcon(Car, 'IconCar');
export const IconWind = createIcon(Wind, 'IconWind');
export const IconTv = createIcon(Tv, 'IconTv');
export const IconFlame = createIcon(Flame, 'IconFlame');
export const IconBed = createIcon(BedDouble, 'IconBed');
export const IconBuilding = createIcon(Building, 'IconBuilding');
export const IconLandmark = createIcon(Landmark, 'IconLandmark');
export const IconTent = createIcon(Tent, 'IconTent');
export const IconWarehouse = createIcon(Warehouse, 'IconWarehouse');
export const IconWaves = createIcon(Waves, 'IconWaves');
export const IconTrees = createIcon(Trees, 'IconTrees');
export const IconUtensils = createIcon(UtensilsCrossed, 'IconUtensils');
export const IconDumbbell = createIcon(Dumbbell, 'IconDumbbell');
export const IconImage = createIcon(ImageIcon, 'IconImage');
export const IconShoppingBag = createIcon(ShoppingBag, 'IconShoppingBag');
export const IconHeartPulse = createIcon(HeartPulse, 'IconHeartPulse');
export const IconWine = createIcon(Wine, 'IconWine');
export const IconCoins = createIcon(Coins, 'IconCoins');
export const IconClipboardList = createIcon(ClipboardList, 'IconClipboardList');
export const IconChefHat = createIcon(ChefHat, 'IconChefHat');
export const IconPalette = createIcon(Palette, 'IconPalette');
export const IconShip = createIcon(Ship, 'IconShip');
export const IconCastle = createIcon(Castle, 'IconCastle');
export const IconBox = createIcon(Box, 'IconBox');
export const IconTreePine = createIcon(TreePine, 'IconTreePine');
export const IconCoffee = createIcon(Coffee, 'IconCoffee');
export const IconTruck = createIcon(Truck, 'IconTruck');
export const IconDroplet = createIcon(Droplet, 'IconDroplet');
export const IconShirt = createIcon(Shirt, 'IconShirt');
export const IconRefreshCw = createIcon(RefreshCw, 'IconRefreshCw');
export const IconCalendarCheck = createIcon(CalendarCheck, 'IconCalendarCheck');
export const IconZap = createIcon(Zap, 'IconZap');
export const IconScissors = createIcon(Scissors, 'IconScissors');
export const IconHeartHandshake = createIcon(HeartHandshake, 'IconHeartHandshake');
export const IconSoup = createIcon(Soup, 'IconSoup');
export const IconList = createIcon(List, 'IconList');

/* —— Offering tabs —— */
export const IconExperiences = createIcon(Sparkles, 'IconExperiences');
export const IconServices = createIcon(Wrench, 'IconServices');

/* —— Stay categories —— */
export const IconVilla = createIcon(Home, 'IconVilla');
export const IconCabin = createIcon(Fence, 'IconCabin');
export const IconBeach = createIcon(Waves, 'IconBeach');
export const IconMountain = createIcon(Mountain, 'IconMountain');
export const IconDesert = createIcon(Flame, 'IconDesert');
export const IconForest = createIcon(Trees, 'IconForest');
export const IconTraditional = createIcon(Building2, 'IconTraditional');
export const IconCity = createIcon(Building2, 'IconCity');
export const IconPool = createIcon(Bath, 'IconPool');
export const IconView = createIcon(Eye, 'IconView');
export const IconFarm = createIcon(LandPlot, 'IconFarm');
export const IconLuxury = createIcon(Gem, 'IconLuxury');
export const IconIsland = createIcon(TreePalm, 'IconIsland');
export const IconDesign = createIcon(Palette, 'IconDesign');

/* —— Experience categories —— */
export const IconCooking = createIcon(ChefHat, 'IconCooking');
export const IconCraft = createIcon(Brush, 'IconCraft');
export const IconTalk = createIcon(MessageCircle, 'IconTalk');
export const IconWellness = createIcon(Flower2, 'IconWellness');
export const IconCamera = createIcon(Camera, 'IconCamera');

/* —— Service categories —— */
export const IconClean = createIcon(Sparkles, 'IconClean');
export const IconRepair = createIcon(Hammer, 'IconRepair');
export const IconTutor = createIcon(BookOpen, 'IconTutor');
export const IconBeauty = createIcon(Droplets, 'IconBeauty');
export const IconCatering = createIcon(UtensilsCrossed, 'IconCatering');

/* —— Profile prompts —— */
export const IconBriefcase = createIcon(Briefcase, 'IconBriefcase');
export const IconSparkles = createIcon(Sparkles, 'IconSparkles');
export const IconPaw = createIcon(PawPrint, 'IconPaw');
export const IconCake = createIcon(Cake, 'IconCake');
export const IconGraduation = createIcon(GraduationCap, 'IconGraduation');
export const IconClock = createIcon(Clock, 'IconClock');
export const IconLightbulb = createIcon(Lightbulb, 'IconLightbulb');
export const IconMusic = createIcon(Music, 'IconMusic');
export const IconBook = createIcon(BookOpen, 'IconBook');
export const IconPlane = createIcon(Plane, 'IconPlane');
export const IconSun = createIcon(Sun, 'IconSun');

/* —— Brand aliases (legacy names) —— */
export const IconLeaf = IconForest;
export const IconDesertSun = IconDesert;
export const IconWater = IconBeach;
export const IconArch = IconTraditional;
export const IconNature = IconFarm;
export const IconCompass = createIcon(Compass, 'IconCompass');
export const IconParty = createIcon(PartyPopper, 'IconParty');
export const IconDot = createIcon(CircleDot, 'IconDot');
export const IconGridAlt = createIcon(Grid3x3, 'IconGridAlt');
export const IconUmbrella = createIcon(Umbrella, 'IconUmbrella');

/** Lookup map for dynamic rendering */
export const Icons = {
  search: IconSearch,
  menu: IconMenu,
  user: IconUser,
  users: IconUsers,
  globe: IconGlobe,
  filter: IconFilter,
  chevronLeft: IconChevronLeft,
  chevronRight: IconChevronRight,
  chevronDown: IconChevronDown,
  ellipsis: IconEllipsis,
  heart: IconHeart,
  star: IconStar,
  map: IconMap,
  grid: IconGrid,
  home: IconHome,
  experiences: IconExperiences,
  services: IconServices,
  villa: IconVilla,
  cabin: IconCabin,
  beach: IconBeach,
  mountain: IconMountain,
  desert: IconDesert,
  forest: IconForest,
  traditional: IconTraditional,
  city: IconCity,
  pool: IconPool,
  view: IconView,
  farm: IconFarm,
  luxury: IconLuxury,
  island: IconIsland,
  design: IconDesign,
  cooking: IconCooking,
  craft: IconCraft,
  talk: IconTalk,
  wellness: IconWellness,
  camera: IconCamera,
  clean: IconClean,
  repair: IconRepair,
  tutor: IconTutor,
  beauty: IconBeauty,
  catering: IconCatering,
  briefcase: IconBriefcase,
  mapPin: IconMapPin,
  sparkles: IconSparkles,
  paw: IconPaw,
  cake: IconCake,
  graduation: IconGraduation,
  clock: IconClock,
  lightbulb: IconLightbulb,
  music: IconMusic,
  book: IconBook,
  languages: IconLanguages,
  plane: IconPlane,
  sun: IconSun,
  luggage: IconLuggage,
} as const;

export type IconName = keyof typeof Icons;

export function getIcon(name: IconName): ComponentType<IconProps> {
  return Icons[name];
}
