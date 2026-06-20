import PersonIcon from '@mui/icons-material/Person';
import BusinessIcon from '@mui/icons-material/Business';
import CategoryIcon from '@mui/icons-material/Category';
import BadgeIcon from '@mui/icons-material/Badge';
import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import ExtensionIcon from '@mui/icons-material/Extension';
import SettingsApplicationsIcon from '@mui/icons-material/SettingsApplications';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import type { AppLayoutNavItem } from '@integrated-systems/shared-ui';

export const NAV_ITEMS: AppLayoutNavItem[] = [
    { path: '/persons', label: 'اشخاص', icon: <PersonIcon /> },
    { path: '/organs', label: 'سازمان‌ها', icon: <BusinessIcon /> },
    { path: '/organ-classes', label: 'طبقات سازمانی', icon: <CategoryIcon /> },
    { path: '/roles', label: 'نقش‌ها', icon: <BadgeIcon /> },
    { path: '/profiles', label: 'پروفایل‌ها', icon: <AssignmentIndIcon /> },
    { path: '/packs', label: 'پک‌ها', icon: <Inventory2Icon /> },
    { path: '/general-packs', label: 'پک عمومی', icon: <ExtensionIcon /> },
    { path: '/packs-config', label: 'پیکربندی پک', icon: <SettingsApplicationsIcon /> },
    { path: '/units', label: 'واحدها', icon: <ViewModuleIcon /> },
  ];
  