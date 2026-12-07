import client from './client';

async function listFeedback() {
  const { data } = await client.get('/feedback');
  return data.data.feedback;
}

async function submitFeedback(payload) {
  const { data } = await client.post('/feedback', payload);
  return data.data.feedback;
}

async function updateFeedbackStatus(feedbackId, status) {
  const { data } = await client.patch(`/admin/feedback/${feedbackId}`, { status });
  return data.data.feedback;
}

export default {
  listFeedback,
  submitFeedback,
  updateFeedbackStatus,
};
