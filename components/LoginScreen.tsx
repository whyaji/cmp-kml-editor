'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from '@mantine/form';
import { TextInput, Button, Paper, Title, Text, Container } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import { login } from '@/lib/api/auth';
import { useAuthStore } from '@/lib/store/auth-store';

export default function LoginScreen() {
  const router = useRouter();
  const { isAuthenticated, setAuth } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);

  // Redirect to dashboard if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push('/');
    }
  }, [isAuthenticated, router]);

  const form = useForm({
    initialValues: {
      username: '',
      password: '',
    },
    validate: {
      username: (value) => (value.length > 0 ? null : 'Username is required'),
      password: (value) => (value.length > 0 ? null : 'Password is required'),
    },
  });

  const loginMutation = useMutation({
    mutationFn: ({ username, password }: { username: string; password: string }) =>
      login(username, password),
    onSuccess: (data) => {
      if (data.success && data.data) {
        setAuth(data.data.user, data.data.token);
        notifications.show({
          title: 'Success',
          message: 'Login successful',
          color: 'green',
        });
        router.push('/');
      }
    },
    onError: (error: Error) => {
      notifications.show({
        title: 'Error',
        message: error.message || 'Login failed',
        color: 'red',
      });
    },
  });

  const handleSubmit = form.onSubmit((values) => {
    loginMutation.mutate(values);
  });

  return (
    <Container size={420} my={40}>
      <Title ta="center" mb="md">
        Welcome back
      </Title>
      <Text c="dimmed" size="sm" ta="center" mt={5} mb="xl">
        Sign in to your account
      </Text>

      <Paper withBorder shadow="md" p={30} mt={30} radius="md">
        <form onSubmit={handleSubmit}>
          <TextInput
            label="Username"
            placeholder="Enter your username"
            required
            {...form.getInputProps('username')}
            mb="md"
          />
          <TextInput
            label="Password"
            placeholder="Enter your password"
            type="password"
            required
            {...form.getInputProps('password')}
            mb="xl"
          />
          <Button
            type="submit"
            fullWidth
            loading={loginMutation.isPending}
            disabled={isLoading || isAuthenticated}>
            Sign in
          </Button>
        </form>
      </Paper>
    </Container>
  );
}
