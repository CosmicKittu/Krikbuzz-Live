const API_BASE = import.meta.env.VITE_API_BASE || '';

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.code = data?.error?.code || 'REQUEST_FAILED';
    throw error;
  }

  return data;
}

export function getHealth() {
  return apiRequest('/api/health');
}

export function signup({ email, password, name }) {
  return apiRequest('/api/auth/signup', {
    method: 'POST',
    body: { email, password, name },
  });
}

export function login({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function getRealMatches() {
  return apiRequest('/api/real-matches');
}

export function getMatches() {
  return apiRequest('/api/matches');
}

export function getMatchSnapshot(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}`);
}

export function getBallsSince(matchId, since = 0) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${encodeURIComponent(since)}`);
}

export function submitPrediction(matchId, { innings, over, bucket }, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
    method: 'POST',
    body: { innings, over, bucket },
    token,
  });
}

export function getMyPredictions(matchId, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`, {
    token,
  });
}

export function getLeaderboard(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`);
}

export function getChat(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`);
}

export function postChat(matchId, { text }, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: 'POST',
    body: { text },
    token,
  });
}

export function askMatchQuestion(matchId, { question }, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: 'POST',
    body: { question },
    token,
  });
}

export function createMatch(match, token) {
  return apiRequest('/api/matches', { method: 'POST', body: match, token });
}

export function recordBall(matchId, delivery, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/balls`, {
    method: 'POST',
    body: delivery,
    token,
  });
}

export function undoBall(matchId, seq, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/balls/${seq}`, {
    method: 'DELETE',
    token,
  });
}

export function stopSimulation(matchId, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
    method: 'DELETE',
    token,
  });
}

export function startSimulation(matchId, token) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
    method: 'POST',
    token,
  });
}
