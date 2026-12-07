import { useEffect, useReducer, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useGradeSystems } from '../../shared/components/Meta/context';
import { useArea, usePostData } from '../../api';
import type { components } from '../../@types/buldreinfo/swagger';
import { neverGuard } from '../../utils/neverGuard';
import type { UseMutateAsyncFunction } from '@tanstack/react-query';

type ExternalLink = components['schemas']['ExternalLink'];
type Redirect = components['schemas']['Redirect'];

type State = Required<
  Pick<
    components['schemas']['Area'],
    | 'accessClosed'
    | 'accessInfo'
    | 'comment'
    | 'forDevelopers'
    | 'id'
    | 'coordinates'
    | 'lockedAdmin'
    | 'lockedSuperadmin'
    | 'name'
    | 'noDogsAllowed'
    | 'pinned'
    | 'regionGradeSystemIds'
    | 'sunFromHour'
    | 'sunToHour'
    | 'sectorOrder'
    | 'sectors'
    | 'trash'
    | 'externalLinks'
    | 'gradeSystemId'
  >
>;

type Update =
  | { action: 'set-data'; data: components['schemas']['Area'] }
  | {
      action: 'set-string';
      key: 'accessInfo' | 'accessClosed' | 'name' | 'comment';
      value: string;
    }
  | {
      action: 'set-boolean';
      key: 'trash' | 'forDevelopers' | 'noDogsAllowed' | 'pinned';
      value: boolean;
    }
  | {
      action: 'set-visibility';
      lockedAdmin: boolean;
      lockedSuperadmin: boolean;
    }
  | {
      action: 'set-number';
      key: 'sunFromHour' | 'sunToHour';
      value: number | undefined;
    }
  | { action: 'set-coord'; key: 'latitude' | 'longitude'; value: string | number }
  | { action: 'set-grade-system'; value: number }
  | { action: 'set-lat-lng'; lat: number; lng: number }
  | { action: 'set-sort'; sectorId: number; sorting: number }
  | { action: 'set-external-links'; externalLinks: ExternalLink[] };

const getCoordValue = (value: string | number): number => {
  const str = String(value).replace(',', '.');
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
};

const DEFAULT_STATE: State = {
  accessClosed: '',
  accessInfo: '',
  comment: '',
  forDevelopers: false,
  id: -1,
  coordinates: { latitude: 0, longitude: 0 },
  lockedAdmin: false,
  lockedSuperadmin: false,
  name: '',
  noDogsAllowed: false,
  pinned: false,
  regionGradeSystemIds: [],
  sunFromHour: 0,
  sunToHour: 0,
  sectorOrder: [],
  sectors: [],
  trash: false,
  externalLinks: [],
  /** Seeded with the first grade system of the region; a saved area keeps the value the backend returns. */
  gradeSystemId: 0,
};

const reducer = (state: State, update: Update): State => {
  switch (update.action) {
    case 'set-data':
      return { ...DEFAULT_STATE, ...update.data };
    case 'set-string':
      return { ...state, [update.key]: update.value };
    case 'set-visibility':
      return {
        ...state,
        lockedAdmin: update.lockedAdmin,
        lockedSuperadmin: update.lockedSuperadmin,
      };
    case 'set-number':
      return { ...state, [update.key]: update.value ?? 0 };
    case 'set-coord':
      return {
        ...state,
        coordinates: {
          ...state.coordinates,
          [update.key]: getCoordValue(update.value),
        },
      };
    case 'set-lat-lng':
      return {
        ...state,
        coordinates: {
          latitude: getCoordValue(update.lat),
          longitude: getCoordValue(update.lng),
        },
      };
    case 'set-sort':
      return {
        ...state,
        sectorOrder: state.sectorOrder.map((order) =>
          order.id === update.sectorId ? { ...order, sorting: update.sorting } : order,
        ),
      };
    case 'set-boolean':
      return { ...state, [update.key]: update.value };
    case 'set-external-links':
      return { ...state, externalLinks: update.externalLinks };
    case 'set-grade-system':
      return { ...state, gradeSystemId: update.value };
    default:
      return neverGuard(update, state);
  }
};

export const useAreaEdit = ({ areaId }: { areaId: number }) => {
  const gradeSystems = useGradeSystems();
  const [state, dispatch] = useReducer(reducer, gradeSystems, (systems) => ({
    ...DEFAULT_STATE,
    gradeSystemId: systems[0]?.id ?? 0,
  }));
  const { data, status, isLoading } = useArea(areaId);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (status === 'success' && data) {
      dispatch({ action: 'set-data', data });
    }
  }, [data, status]);

  const saveMutation = usePostData<State, Redirect>(`/areas`, {
    mutationKey: [`/areas`, { id: areaId }],
    select: (res) => res.json(),
    fetchOptions: {
      consistencyAction: 'nop',
      invalidateActivityFeed: true,
    },
    onSuccess: (redirect) => {
      const id = redirect.idArea && redirect.idArea > 0 ? redirect.idArea : areaId;
      if (id > 0) {
        // `useArea` keys its query as `['/areas/:id', { id }]` (a string first element), so the
        // invalidation must match that exact shape — a `['/areas', { id }]` key would miss it and
        // leave the stale cached area payload (30 min staleTime) on the page after an edit.
        queryClient.invalidateQueries({
          queryKey: [`/areas/${id}`, { id }],
        });
      }
    },
  });

  return {
    area: state,
    isLoading: areaId > 0 ? isLoading : false,
    isSaving: saveMutation.isPending,
    save: saveMutation.mutateAsync as UseMutateAsyncFunction<Redirect, unknown, State>,
    setString: useCallback(
      (key: 'accessInfo' | 'accessClosed' | 'name' | 'comment') => (_: unknown, d: { value?: string | number }) =>
        dispatch({ action: 'set-string', key, value: d.value ? String(d.value) : '' }),
      [],
    ),
    setVisibility: useCallback(
      ({ lockedAdmin, lockedSuperadmin }: { lockedAdmin: boolean; lockedSuperadmin: boolean }) =>
        dispatch({ action: 'set-visibility', lockedAdmin, lockedSuperadmin }),
      [],
    ),
    setNumber: useCallback(
      (key: 'sunFromHour' | 'sunToHour') => (_: unknown, d: { value?: number }) =>
        dispatch({ action: 'set-number', key, value: d.value ? Number(d.value) : undefined }),
      [],
    ),
    setCoord: useCallback(
      (key: 'latitude' | 'longitude') => (_: unknown, d: { value?: string | number }) =>
        dispatch({ action: 'set-coord', key, value: d.value ?? '' }),
      [],
    ),
    setLatLng: useCallback(
      (payload: { latlng: { lat: number; lng: number } }) =>
        dispatch({
          action: 'set-lat-lng',
          lat: payload.latlng?.lat || 0,
          lng: payload.latlng?.lng || 0,
        }),
      [],
    ),
    setSectorSort: useCallback(
      (sectorId: number) => (_: unknown, d: { value?: string | number }) =>
        dispatch({ action: 'set-sort', sectorId, sorting: Number(d.value) || 0 }),
      [],
    ),
    setBoolean: useCallback(
      (key: 'trash' | 'forDevelopers' | 'noDogsAllowed' | 'pinned') => (_: unknown, d: { checked?: boolean }) =>
        dispatch({ action: 'set-boolean', key, value: !!d.checked }),
      [],
    ),
    setExternalLinks: useCallback(
      (externalLinks: ExternalLink[]) => dispatch({ action: 'set-external-links', externalLinks }),
      [],
    ),
    setGradeSystem: useCallback(
      (value: number) => dispatch({ action: 'set-grade-system', value: value > 0 ? value : 0 }),
      [],
    ),
  };
};
