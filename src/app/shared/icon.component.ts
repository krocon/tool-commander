import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Folder,
  FolderGit2,
  FolderOpen,
  GitBranch,
  HardDrive,
  Info,
  KeyRound,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  MoreHorizontal,
  Palette,
  Pin,
  PinOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Terminal,
  Trash2,
  Wrench,
  X,
} from 'lucide';

type IconNode = readonly [tag: string, attrs: Record<string, string | number | undefined>][];

const ICONS = {
  activity: Activity,
  'alert-circle': AlertCircle,
  'arrow-down-to-line': ArrowDownToLine,
  check: Check,
  'check-circle': CheckCircle2,
  'chevron-right': ChevronRight,
  clock: Clock,
  copy: Copy,
  download: Download,
  'external-link': ExternalLink,
  folder: Folder,
  'folder-git': FolderGit2,
  'folder-open': FolderOpen,
  'git-branch': GitBranch,
  'hard-drive': HardDrive,
  info: Info,
  key: KeyRound,
  grid: LayoutGrid,
  maximize: Maximize2,
  minimize: Minimize2,
  moon: Moon,
  more: MoreHorizontal,
  palette: Palette,
  pin: Pin,
  'pin-off': PinOff,
  play: Play,
  plus: Plus,
  refresh: RefreshCw,
  rollback: RotateCcw,
  search: Search,
  settings: Settings,
  'shield-alert': ShieldAlert,
  'shield-check': ShieldCheck,
  sun: Sun,
  terminal: Terminal,
  trash: Trash2,
  wrench: Wrench,
  x: X,
} as const satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      [attr.width]="size()"
      [attr.height]="size()"
      aria-hidden="true"
    >
      @for (node of nodes(); track $index) {
        @switch (node[0]) {
          @case ('path') {
            <path [attr.d]="node[1]['d']" />
          }
          @case ('circle') {
            <circle [attr.cx]="node[1]['cx']" [attr.cy]="node[1]['cy']" [attr.r]="node[1]['r']" />
          }
          @case ('rect') {
            <rect
              [attr.x]="node[1]['x']"
              [attr.y]="node[1]['y']"
              [attr.width]="node[1]['width']"
              [attr.height]="node[1]['height']"
              [attr.rx]="node[1]['rx']"
              [attr.ry]="node[1]['ry']"
            />
          }
          @case ('line') {
            <line
              [attr.x1]="node[1]['x1']"
              [attr.y1]="node[1]['y1']"
              [attr.x2]="node[1]['x2']"
              [attr.y2]="node[1]['y2']"
            />
          }
          @case ('polyline') {
            <polyline [attr.points]="node[1]['points']" />
          }
          @case ('polygon') {
            <polygon [attr.points]="node[1]['points']" />
          }
        }
      }
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
    `,
  ],
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<number>(16);

  readonly nodes = computed<IconNode>(() => ICONS[this.name()]);
}
