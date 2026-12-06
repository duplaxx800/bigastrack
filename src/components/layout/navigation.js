import {
  Boxes,
  ClipboardList,
  Compass,
  FileText,
  LayoutDashboard,
  MapPin,
  PackageCheck,
  Settings,
  Users,
} from '../common/icons'
import { ROLES } from '../../constants/roles'

export const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/decision-support', label: 'Decision support', icon: Compass },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/supply', label: 'Restock requests', icon: ClipboardList },
      { to: '/inventory/receiving', label: 'Receiving', icon: PackageCheck },
      { to: '/inventory', label: 'Stock ledger', icon: Boxes, end: true },
      { to: '/distribution', label: 'Distribution', icon: MapPin },
    ],
  },
  {
    label: 'Analysis',
    items: [{ to: '/reports', label: 'Reports', icon: FileText }],
  },
  {
    label: 'Administration',
    roles: [ROLES.ADMIN],
    items: [
      { to: '/users', label: 'Users', icon: Users },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
]
