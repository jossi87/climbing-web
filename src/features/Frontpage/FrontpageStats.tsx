import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Database, CheckCircle, Globe, Map, Pin, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { numberWithCommas } from '../../api';
import { cn } from '../../lib/utils';
import type { components } from '../../@types/buldreinfo/swagger';
import { Card, SectionLabel } from '../../shared/ui';
import { designContract } from '../../design/contract';

type PinnedArea = components['schemas']['FrontpagePinnedArea'];

/**
 * Outer corners must match the parent `Card` radius — otherwise `hover:border-brand-border` draws a square
 * and looks clipped / wrong vs the rounded shell (glow “missing” at corners).
 */
function statTileOuterRadius(placement: 'top' | 'sidebar', index: number): string {
  if (placement === 'top') {
    if (index === 0) return 'rounded-l-xl';
    if (index === 3) return 'rounded-r-xl';
    return '';
  }
  const corners: Record<number, string> = {
    0: 'rounded-tl-xl',
    1: 'rounded-tr-xl',
    2: 'rounded-bl-xl',
    3: 'rounded-br-xl',
  };
  return corners[index] ?? '';
}

/**
 * Fixed height (not min-h): loaded content is taller than the old 5rem minimum, which caused a visible jump when skeletons resolved.
 * Tiles sit on the same `surface-card` face as the shell (`panelStatCell`); hover lifts to `surface-raised` like list rows.
 */
const statTileBaseClass = cn(
  designContract.surfaces.panelStatCell,
  'group relative flex h-[6rem] w-full shrink-0 flex-col items-center justify-center overflow-hidden p-3 text-center sm:h-[6.875rem] sm:p-4',
);

type StatItemProps = {
  to?: string;
  icon: LucideIcon | React.ElementType;
  label: string;
  value?: number | string;
  loading?: boolean;
  /** Match parent card rounding so hover border follows the visible corners. */
  tileRadiusClass?: string;
};

/**
 * Fixed pixel box for the stat value — skeleton and digits are stacked in the same absolute layer
 * so swapping loading → loaded cannot change row height (major CLS fix).
 */
const statValueShellClass = 'relative h-8 w-full shrink-0 sm:h-9';

const StatItem = ({ to, icon: Icon, label, value, loading, tileRadiusClass }: StatItemProps) => {
  const content = (
    <div className={cn(statTileBaseClass, tileRadiusClass)}>
      <div
        className={cn(
          'relative z-[1] mb-1.5 shrink-0 text-slate-400 transition-colors sm:mb-2',
          'group-hover:text-slate-300',
          loading && 'animate-pulse',
        )}
      >
        <Icon size={16} strokeWidth={2} />
      </div>
      <div className='relative z-[1] flex min-w-0 flex-col items-center justify-center gap-0.5'>
        <div className={statValueShellClass}>
          <div
            className={cn(
              'absolute inset-0 flex items-center justify-center',
              !loading && 'pointer-events-none opacity-0',
            )}
            aria-hidden={!loading}
          >
            <div className='skeleton-bar h-4 w-12 animate-pulse rounded-md sm:w-14' />
          </div>
          <div
            className={cn(
              'absolute inset-0 flex items-center justify-center',
              loading && 'pointer-events-none opacity-0',
              (value === undefined || value === '') && !loading && 'opacity-0',
            )}
          >
            {value !== undefined && value !== '' ? (
              <span className='text-base leading-none font-medium tracking-tight whitespace-nowrap text-slate-300 tabular-nums sm:text-lg'>
                {value}
              </span>
            ) : null}
          </div>
        </div>
        <div className='flex h-4 shrink-0 items-center justify-center'>
          <SectionLabel
            className={cn(
              '!text-[10px] !leading-none !tracking-[0.06em] text-slate-400 sm:!text-[11px] sm:!tracking-[0.1em]',
              !loading && 'transition-colors group-hover:text-slate-400',
            )}
          >
            {label}
          </SectionLabel>
        </div>
      </div>
    </div>
  );

  return to ? (
    <Link to={to} className='block h-full w-full'>
      {content}
    </Link>
  ) : (
    <div className='h-full w-full'>{content}</div>
  );
};

type FrontpageStatsProps = {
  stats?: components['schemas']['FrontpageStats'];
  /** e.g. `/regions/bouldering` — must match `Regions` tab slugs. */
  regionsTo: string;
  /** From meta.regions (regions of the active discipline), not from stats API. */
  numRegions: number;
  regionsLoading: boolean;
  statsLoading: boolean;
  isBouldering?: boolean;
  /**
   * `top` — full-width strip (`lg:hidden`): one row of four through tablet/iPad.
   * `sidebar` — aside column (`lg+`): 2×2 so cells stay readable.
   */
  placement: 'top' | 'sidebar';
  /** Admin-picked area links (`area.pinned`) — rendered as one extra line under the tiles. */
  pinnedAreas?: PinnedArea[];
  /** Name of the active (“site”) region; pins from any other region get a parenthesised region suffix. */
  activeRegionName?: string;
};

/**
 * Full-width line under the stat tiles: a pin, then the pinned areas separated by a middle dot. Deliberately no
 * caption — the pin glyph carries the meaning and a “Pinned areas” label was pure chrome next to four labelled tiles.
 *
 * The list can span regions (followed regions + the active one), so a pin from another region is suffixed with
 * `(Region)`; pins in the region being viewed stay bare, where the suffix would be noise on every item.
 */
const PinnedAreasLine = ({
  pinnedAreas,
  activeRegionName,
}: {
  pinnedAreas: PinnedArea[];
  activeRegionName?: string;
}) => {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('frontpage.pinnedAreas')}
      className={cn(
        'bg-surface-card flex items-center gap-2 px-3 py-2 sm:px-4',
        designContract.surfaces.shellHairline,
        'border-t',
      )}
    >
      <Pin size={13} strokeWidth={2.25} aria-hidden className='shrink-0 text-slate-400' />
      <span className='flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] leading-tight'>
        {pinnedAreas.map((a, i) => (
          <Fragment key={a.areaId ?? a.areaName}>
            {i > 0 && (
              <span aria-hidden className='text-slate-500'>
                ·
              </span>
            )}
            <Link
              to={`/area/${a.areaId ?? 0}`}
              className='hover:text-brand focus-visible:text-brand max-w-full truncate font-medium text-slate-200 transition-colors focus-visible:outline-none'
            >
              {a.areaName}
              {a.regionName && a.regionName !== activeRegionName ? (
                <span className='font-normal text-slate-400'> ({a.regionName})</span>
              ) : null}
            </Link>
          </Fragment>
        ))}
      </span>
    </nav>
  );
};

/** Same height as `PinnedAreasLine` so resolving `/frontpage` does not shove the panels below it. */
export const FrontpageStats = ({
  stats,
  regionsTo,
  numRegions,
  regionsLoading,
  statsLoading,
  isBouldering,
  placement,
  pinnedAreas,
  activeRegionName,
}: FrontpageStatsProps) => {
  const { t } = useTranslation();
  const pins = pinnedAreas ?? [];

  return (
    <Card flush className='border-0'>
      <div
        className={cn(
          'bg-surface-card grid gap-px overflow-hidden',
          placement === 'top'
            ? 'min-h-[6rem] grid-cols-4 sm:min-h-[6.875rem]'
            : 'min-h-[calc(6.875rem*2+1px)] grid-cols-2',
        )}
      >
        <StatItem
          to={regionsTo}
          icon={Globe}
          label={t('frontpage.statRegions')}
          value={regionsLoading ? undefined : numberWithCommas(numRegions)}
          loading={regionsLoading}
          tileRadiusClass={statTileOuterRadius(placement, 0)}
        />
        <StatItem
          to='/areas'
          icon={Map}
          label={t('frontpage.statAreas')}
          value={stats ? numberWithCommas(stats.areas ?? 0) : undefined}
          loading={statsLoading}
          tileRadiusClass={statTileOuterRadius(placement, 1)}
        />
        <StatItem
          to='/problems'
          icon={Database}
          label={isBouldering ? t('frontpage.statProblems') : t('frontpage.statRoutes')}
          value={stats ? numberWithCommas(stats.problems ?? 0) : undefined}
          loading={statsLoading}
          tileRadiusClass={statTileOuterRadius(placement, 2)}
        />
        <StatItem
          to='/ticks/1'
          icon={CheckCircle}
          label={t('frontpage.statTicks')}
          value={stats ? numberWithCommas(stats.ticks ?? 0) : undefined}
          loading={statsLoading}
          tileRadiusClass={statTileOuterRadius(placement, 3)}
        />
      </div>
      {/*
        Optional line: pins arrive with the same `/frontpage` payload as the tiles. No skeleton — reserving height for
        content that usually does not exist would make the region without pins jump on every load.
      */}
      {pins.length > 0 ? <PinnedAreasLine pinnedAreas={pins} activeRegionName={activeRegionName} /> : null}
    </Card>
  );
};
