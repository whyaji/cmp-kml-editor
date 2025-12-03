'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { LatLngExpression } from 'leaflet';
import {
  Container,
  Paper,
  Title,
  Text,
  Button,
  Group,
  Stack,
  TextInput,
  Table,
  Loader,
  Alert,
  Avatar,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useAuthStore } from '@/lib/store/auth-store';
import { refreshToken } from '@/lib/api/auth';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from '@mantine/form';
import { getBlockCord, updateBlockCordCoordinates } from '@/lib/api/block-cord';

// Dynamically import map component to avoid SSR issues
const BlockCordMap = dynamic(() => import('./BlockCordMap'), {
  ssr: false,
});

export default function DashboardScreen() {
  const router = useRouter();
  const { user, token, isAuthenticated, clearAuth, updateToken } = useAuthStore();

  const form = useForm({
    initialValues: {
      estate: '',
      afdeling: '',
      block: '',
    },
    validate: {
      estate: (value) => (value.length > 0 ? null : 'Estate is required'),
      afdeling: (value) => (value.length > 0 ? null : 'Afdeling is required'),
      block: (value) => (value.length > 0 ? null : 'Block is required'),
    },
  });

  const refreshTokenMutation = useMutation({
    mutationFn: (refreshTokenValue: string) => refreshToken(refreshTokenValue),
    onSuccess: (data) => {
      if (data.success && data.data) {
        updateToken(data.data.token);
        notifications.show({
          title: 'Success',
          message: 'Token refreshed',
          color: 'green',
        });
      }
    },
    onError: (error: Error) => {
      notifications.show({
        title: 'Error',
        message: error.message || 'Token refresh failed',
        color: 'red',
      });
      clearAuth();
      router.push('/login');
    },
  });

  const {
    data: blockCordData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['block-cord', form.values.estate, form.values.afdeling, form.values.block],
    queryFn: () => getBlockCord(form.values.estate, form.values.afdeling, form.values.block),
    enabled: false, // Only fetch when manually triggered
  });

  // State to track edited coordinates
  const [editedCoordinates, setEditedCoordinates] = useState<Array<{
    id: number | string;
    lat: number;
    lon: number;
  }> | null>(null);

  // State to track deleted coordinate IDs
  const [deletedCoordinateIds, setDeletedCoordinateIds] = useState<Set<number | string>>(new Set());

  // Prepare map data
  const mapData = useMemo(() => {
    if (!blockCordData?.success || !blockCordData.data || blockCordData.data.length === 0) {
      return null;
    }

    // Filter out deleted coordinates
    const filteredData = blockCordData.data.filter((item) => !deletedCoordinateIds.has(item.id));

    // Use edited coordinates if available, otherwise use original data
    const dataToUse = editedCoordinates
      ? filteredData.map((item) => {
          const edited = editedCoordinates.find((ec) => ec.id === item.id);
          return edited ? { ...item, lat: edited.lat, lon: edited.lon } : item;
        })
      : filteredData;

    const positions: LatLngExpression[] = dataToUse
      .filter((item) => item.lat && item.lon)
      .map((item) => [item.lat, item.lon] as LatLngExpression);

    return {
      positions,
      markers: dataToUse.filter((item) => item.lat && item.lon),
    };
  }, [blockCordData, editedCoordinates, deletedCoordinateIds]);

  // Mutation for updating coordinates
  const updateCoordinatesMutation = useMutation({
    mutationFn: ({
      coordinates,
      deletedIds,
    }: {
      coordinates: Array<{ id: number | string; lat: number; lon: number }>;
      deletedIds: Array<number | string>;
    }) => updateBlockCordCoordinates(coordinates, deletedIds),
    onSuccess: (data) => {
      notifications.show({
        title: 'Success',
        message: data.message || 'Coordinates saved successfully',
        color: 'green',
      });
      // Refetch data to get updated coordinates from server
      refetch();
      // Clear edited coordinates state since we've saved
      setEditedCoordinates(null);
    },
    onError: (error: Error) => {
      notifications.show({
        title: 'Error',
        message: error.message || 'Failed to save coordinates',
        color: 'red',
      });
    },
  });

  // Reset edited coordinates when new data is fetched
  useEffect(() => {
    if (blockCordData?.success) {
      setEditedCoordinates(null);
      setDeletedCoordinateIds(new Set());
    }
  }, [blockCordData?.success]);

  const handleCoordinatesChange = (
    coordinates: Array<{ id: number | string; lat: number; lon: number }>,
    deletedIds: Array<number | string>
  ) => {
    // Update deleted IDs state for immediate UI update
    setDeletedCoordinateIds(new Set(deletedIds));
    // Save coordinates to the server
    updateCoordinatesMutation.mutate({ coordinates, deletedIds });
  };

  useEffect(() => {
    if (!isAuthenticated || !user) {
      router.push('/login');
      return;
    }

    // Check if access token is expired and refresh if needed
    if (token) {
      const expiryTime = new Date(token.accessTokenExpiredAt).getTime();
      const now = Date.now();
      const timeUntilExpiry = expiryTime - now;

      // If token expires in less than 5 minutes, refresh it
      if (timeUntilExpiry < 5 * 60 * 1000 && timeUntilExpiry > 0) {
        refreshTokenMutation.mutate(token.refreshToken);
      }
    }
  }, [isAuthenticated, user, token, router, refreshTokenMutation]);

  const handleLogout = async () => {
    // Clear auth state
    clearAuth();

    // Clear cookie by calling logout endpoint (optional, or just clear client-side)
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      // Ignore errors
    }

    notifications.show({
      title: 'Logged out',
      message: 'You have been logged out successfully',
      color: 'blue',
    });
    router.push('/login');
  };

  const handleSearch = form.onSubmit(() => {
    refetch();
  });

  if (!isAuthenticated || !user) {
    return null;
  }

  return (
    <Container size="lg" py="xl">
      <Paper shadow="sm" p="xl" radius="md" withBorder>
        <Stack gap="md">
          <Group justify="space-between" align="center">
            <div>
              <Title order={1}>Dashboard</Title>
              <Text c="dimmed" size="sm" mt="xs">
                Welcome to your dashboard
              </Text>
            </div>
            <Group gap="md">
              <Group gap="sm">
                <Avatar size="md" radius="xl" color="blue">
                  {user.nama
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)}
                </Avatar>
                <div>
                  <Text size="sm" fw={500}>
                    {user.nama}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {user.username}
                  </Text>
                </div>
              </Group>
              <Button variant="outline" color="red" onClick={handleLogout}>
                Logout
              </Button>
            </Group>
          </Group>

          <Paper p="md" withBorder mt="xl">
            <Title order={3} mb="md">
              Block Cord Search
            </Title>
            <form onSubmit={handleSearch}>
              <Stack gap="md">
                <Group grow>
                  <TextInput
                    label="Estate"
                    placeholder="Enter estate"
                    required
                    {...form.getInputProps('estate')}
                  />
                  <TextInput
                    label="Afdeling"
                    placeholder="Enter afdeling"
                    required
                    {...form.getInputProps('afdeling')}
                  />
                  <TextInput
                    label="Block"
                    placeholder="Enter block"
                    required
                    {...form.getInputProps('block')}
                  />
                </Group>
                <Button type="submit" loading={isLoading}>
                  Search
                </Button>
              </Stack>
            </form>

            {error && (
              <Alert color="red" mt="md">
                {(error as Error).message || 'Failed to fetch block cord data'}
              </Alert>
            )}

            {isLoading && (
              <Group justify="center" mt="md">
                <Loader />
              </Group>
            )}

            {blockCordData && blockCordData.success && (
              <Stack gap="md" mt="md">
                <Text size="sm" c="dimmed">
                  Found {blockCordData.data.length} record(s)
                </Text>

                {/* Map Section */}
                {mapData && mapData.positions.length > 0 && (
                  <Paper withBorder p="md" mt="md">
                    <Title order={4} mb="sm">
                      Location Map
                    </Title>
                    <BlockCordMap
                      positions={mapData.positions}
                      markers={mapData.markers}
                      onCoordinatesChange={handleCoordinatesChange}
                      isSaving={updateCoordinatesMutation.isPending}
                    />
                  </Paper>
                )}

                {mapData && mapData.markers.length > 0 ? (
                  <Table striped highlightOnHover withTableBorder withColumnBorders>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>ID</Table.Th>
                        <Table.Th>Region</Table.Th>
                        <Table.Th>Company</Table.Th>
                        <Table.Th>Wilayah</Table.Th>
                        <Table.Th>Estate</Table.Th>
                        <Table.Th>Afdeling</Table.Th>
                        <Table.Th>Block</Table.Th>
                        <Table.Th>Year Plant</Table.Th>
                        <Table.Th>KD PMMP</Table.Th>
                        <Table.Th>Latitude</Table.Th>
                        <Table.Th>Longitude</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {mapData.markers.map((row) => (
                        <Table.Tr key={row.id}>
                          <Table.Td>{row.id}</Table.Td>
                          <Table.Td>{row.region}</Table.Td>
                          <Table.Td>{row.company}</Table.Td>
                          <Table.Td>{row.wilayah}</Table.Td>
                          <Table.Td>{row.estate}</Table.Td>
                          <Table.Td>{row.afdeling}</Table.Td>
                          <Table.Td>{row.block}</Table.Td>
                          <Table.Td>{row.year_plant || '-'}</Table.Td>
                          <Table.Td>{row.kd_pmmp}</Table.Td>
                          <Table.Td>{row.lat}</Table.Td>
                          <Table.Td>{row.lon}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                ) : (
                  <Alert color="blue" mt="md">
                    No records found
                  </Alert>
                )}
              </Stack>
            )}
          </Paper>
        </Stack>
      </Paper>
    </Container>
  );
}
