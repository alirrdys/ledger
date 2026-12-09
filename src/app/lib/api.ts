import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { Account, Category, Me, Overview, Reports, Transaction } from '../../shared/types'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {}
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...rest,
    headers: {
      accept: 'application/json',
      ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(rest.headers ?? {}),
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })
  if (!response.ok) {
    let message = response.statusText
    let code: string | undefined
    try {
      const body = (await response.json()) as { error?: string; message?: string }
      message = body.message ?? body.error ?? message
      code = body.error
    } catch {
      /* no body */
    }
    throw new ApiError(response.status, message, code)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

// Queries

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/me'), retry: false, staleTime: 60_000 })
export const useOverview = () => useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('/overview') })
export const useReports = (month: string) =>
  useQuery({ queryKey: ['reports', month], queryFn: () => api<Reports>(`/reports?month=${month}`), placeholderData: (previous) => previous })
export const useCategories = (month?: string) =>
  useQuery({ queryKey: ['categories', month ?? 'current'], queryFn: () => api<{ items: Category[] }>(`/categories${month ? `?month=${month}` : ''}`) })
export const useAccounts = () => useQuery({ queryKey: ['accounts'], queryFn: () => api<{ items: Account[] }>('/accounts') })

export interface TxQuery {
  month: string
  type?: string
  categoryId?: string
  accountId?: string
  q?: string
}

export const useTransactions = (query: TxQuery) =>
  useQuery({
    queryKey: ['transactions', query],
    queryFn: () => {
      const params = new URLSearchParams({ month: query.month })
      if (query.type) params.set('type', query.type)
      if (query.categoryId) params.set('categoryId', query.categoryId)
      if (query.accountId) params.set('accountId', query.accountId)
      if (query.q) params.set('q', query.q)
      return api<{ month: string; items: Transaction[]; totals: { income: number; expense: number; net: number }; count: number }>(
        `/transactions?${params}`,
      )
    },
    placeholderData: (previous) => previous,
  })

// Mutations. Each invalidates the lists it can affect.

export const financeKeys = ['overview', 'reports', 'transactions', 'categories', 'accounts']

export function useInvalidate() {
  const client = useQueryClient()
  return (...keys: string[]) => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] })))
}

export function useApiMutation<TInput, TResult>(
  run: (input: TInput) => Promise<TResult>,
  invalidates: string[],
  options?: { onSuccess?: (result: TResult, input: TInput) => void },
) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: run,
    onSuccess: async (result, input) => {
      await invalidate(...invalidates)
      options?.onSuccess?.(result, input)
    },
  })
}
