import { authenticatedFetch } from '@/lib/authenticatedFetch';

export interface BlockCordData {
  id: number;
  region: string;
  company: string;
  wilayah: string;
  estate: string;
  afdeling: string;
  block: string;
  year_plant: string | null;
  kd_pmmp: string;
  lat: number;
  lon: number;
  created_at: string;
  updated_at: string;
}

export interface BlockCordResponse {
  success: boolean;
  message: string;
  data: BlockCordData[];
}

export async function getBlockCord(
  estate: string,
  afdeling: string,
  block: string
): Promise<BlockCordResponse> {
  const params = new URLSearchParams({
    estate,
    afdeling,
    block,
  });

  const response = await authenticatedFetch(`/api/block-cord?${params.toString()}`, {
    method: 'GET',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch block cord data');
  }

  return response.json();
}

export interface UpdateCoordinatesRequest {
  coordinates: Array<{ id: number | string; lat: number; lon: number }>;
  deletedIds?: Array<number | string>;
}

export interface UpdateCoordinatesResponse {
  success: boolean;
  message: string;
  data?: { updatedCount: number; deletedCount: number };
}

export async function updateBlockCordCoordinates(
  coordinates: Array<{ id: number | string; lat: number; lon: number }>,
  deletedIds?: Array<number | string>
): Promise<UpdateCoordinatesResponse> {
  const response = await authenticatedFetch('/api/block-cord', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ coordinates, deletedIds: deletedIds || [] }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to update block cord coordinates');
  }

  return response.json();
}
