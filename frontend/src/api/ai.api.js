import client from './client';

async function parseDish({ transcript, language = 'en-US' }) {
  const { data } = await client.post('/ai/parse-dish', { transcript, language });
  return data.data; // { provider, dish }
}

async function parseCommand({ transcript, language = 'en-US' }) {
  const { data } = await client.post('/ai/parse-command', { transcript, language });
  return data.data; // { provider, command }
}

export default {
  parseDish,
  parseCommand,
};
