import { apiRequest } from './apiClient'

export async function createPrescriptionRequest(payload) {
  return apiRequest('/api/prescription-requests', { method: 'POST', body: payload })
}

export async function loadPrescriptionRequests(token) {
  const result = await apiRequest('/api/staff/prescription-requests', { token })
  return result.requests || []
}

export async function updatePrescriptionRequest(id, patch, token) {
  const result = await apiRequest(`/api/staff/prescription-requests/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: patch, token,
  })
  return result.request
}
