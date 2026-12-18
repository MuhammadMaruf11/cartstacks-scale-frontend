import type { IconType } from "react-icons";
import {
  MdAcUnit,
  MdAccountBalanceWallet,
  MdApps,
  MdArrowForward,
  MdAssignmentReturn,
  MdBolt,
  MdCampaign,
  MdCategory,
  MdCheckroom,
  MdChevronRight,
  MdConfirmationNumber,
  MdDevices,
  MdFavorite,
  MdFavoriteBorder,
  MdFiberNew,
  MdGridView,
  MdKitchen,
  MdLocalActivity,
  MdLocalFireDepartment,
  MdLocalShipping,
  MdMemory,
  MdPayments,
  MdPhotoCamera,
  MdPower,
  MdRateReview,
  MdRedeem,
  MdSecurity,
  MdSell,
  MdStorefront,
  MdSupportAgent,
  MdShoppingBag,
  MdShoppingCart,
  MdSportsEsports,
  MdSportsMotorsports,
  MdStar,
  MdTimer,
  MdTrendingUp,
  MdTwoWheeler,
  MdVerified,
  MdVerifiedUser,
  MdWatch,
} from "react-icons/md";
import { FaEye } from "react-icons/fa";

// The design reference draws its icons with the Material Symbols web font.
// The project already ships react-icons, whose `md` set is the same Material
// glyph family — so the design's icons are mapped here instead of adding a
// font or a dependency.
const ICONS = {
  ac_unit: MdAcUnit,
  account_balance_wallet: MdAccountBalanceWallet,
  apps: MdApps,
  arrow_forward: MdArrowForward,
  assignment_return: MdAssignmentReturn,
  bolt: MdBolt,
  campaign: MdCampaign,
  category: MdCategory,
  checkroom: MdCheckroom,
  chevron_right: MdChevronRight,
  confirmation_number: MdConfirmationNumber,
  devices: MdDevices,
  favorite: MdFavorite,
  favorite_border: MdFavoriteBorder,
  fiber_new: MdFiberNew,
  grid_view: MdGridView,
  kitchen: MdKitchen,
  local_activity: MdLocalActivity,
  local_fire_department: MdLocalFireDepartment,
  local_shipping: MdLocalShipping,
  memory: MdMemory,
  payments: MdPayments,
  photo_camera: MdPhotoCamera,
  power: MdPower,
  rate_review: MdRateReview,
  redeem: MdRedeem,
  security: MdSecurity,
  sell: MdSell,
  storefront: MdStorefront,
  support_agent: MdSupportAgent,
  shopping_bag: MdShoppingBag,
  shopping_cart: MdShoppingCart,
  sports_esports: MdSportsEsports,
  sports_motorsports: MdSportsMotorsports,
  star: MdStar,
  timer: MdTimer,
  trending_up: MdTrendingUp,
  two_wheeler: MdTwoWheeler,
  verified: MdVerified,
  verified_user: MdVerifiedUser,
  watch: MdWatch,
  eyeView: FaEye,
} satisfies Record<string, IconType>;

export type HomeIconName = keyof typeof ICONS;

/** Sized with the surrounding font-size, e.g. className="text-[20px]". */
export default function HomeIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon: IconType = ICONS[name as HomeIconName] ?? MdCategory;
  return <Icon className={className} aria-hidden />;
}
