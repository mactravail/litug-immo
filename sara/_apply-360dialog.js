// Adapt Sara workflow (Meta -> 360dialog) + make it robust + SAFE (allowlist) on a live number.
// Transforms from the original backup sara/_deployed-workflow.json. Idempotent.
//
// SOURCE UNIQUE du prompt + de l'outil : ./build-sara-workflow.js (suit regle_sara.md).
// Ce script applique l'INFRA (360dialog, vocal, allowlist, modèle) PAR-DESSUS le dump live,
// et y injecte le MÊME prompt/outil que le workflow importable -> plus de dérive.
const fs = require('fs');
const { SARA_SYSTEM_PROMPT, SARA_TOOL } = require('./build-sara-workflow');
const w = JSON.parse(fs.readFileSync('d:/litug Immo/sara/_deployed-workflow.json', 'utf8'));

const API = 'https://n8n.litug.com/api/v1';
const KEY = process.env.N8N_API_KEY;
const D360 = process.env.D360_KEY;
const EL = process.env.EL_KEY; // ElevenLabs API key (Speech-to-Text)
const ALLOWLIST = process.env.ALLOWLIST || '__NONE__'; // intl numbers w/o +, comma-sep. __NONE__ = silence everyone.

// 1) SAFETY allowlist + routing multi-vendeur via whatsapp_numbers.
//    $1 = phone_number_id (numéro Sara côté 360dialog)  -> résout le seller_id
//    $2 = from           (numéro acheteur)               -> vérifié contre l'allowlist
//    Si le phone_number_id n'est pas dans whatsapp_numbers OU l'acheteur pas dans l'allowlist -> 0 ligne -> silence.
const resolve = w.nodes.find(n => n.name === 'Résoudre le vendeur');
resolve.parameters.query =
  "-- Multi-tenant + allowlist. $1 = phone_number_id (Sara), $2 = from (acheteur).\n" +
  "select wn.seller_id\n" +
  "from whatsapp_numbers wn\n" +
  "where wn.phone_number_id = $1\n" +
  "  and $2 = any(string_to_array('" + ALLOWLIST + "', ','));";
resolve.parameters.options.queryReplacement =
  "={{ $('Extraire le message').item.json.phone_number_id }},={{ $('Extraire le message').item.json.from }}";

// 2) Fan-out fix: terrains as ONE aggregated row (keeps the flow at 1 item end-to-end).
//    Inclut `surface` (migration 013) pour que Sara puisse afficher 📏 (regle_sara.md).
const lands = w.nodes.find(n => n.name === 'Charger terrains');
lands.parameters.query =
  "select coalesce(json_agg(t), '[]'::json) as lands from (\n" +
  "  select id, title, zone, surface, price_fcfa, document_type, description\n" +
  "  from public_lands\n" +
  "  where seller_id = $1 and sale_status = 'disponible'\n" +
  "  order by price_fcfa asc\n" +
  ") t;";

// 3) KB always returns exactly 1 row (scalar subqueries) -> never kills the chain if a seller has no KB.
//    business_name via la vue public_sellers (migration 013) : sara_role n'a AUCUN droit sur `sellers`.
const kb = w.nodes.find(n => n.name === 'Charger base de connaissances');
kb.parameters.query =
  "select\n" +
  "  (select business_name from public_sellers        where id        = $1) as business_name,\n" +
  "  (select presentation  from seller_knowledge_base where seller_id = $1) as presentation,\n" +
  "  (select faq           from seller_knowledge_base where seller_id = $1) as faq,\n" +
  "  (select ton           from seller_knowledge_base where seller_id = $1) as ton;";

// 4) COMMERCIAL prompt = SOURCE UNIQUE (build-sara-workflow.js -> regle_sara.md).
//    Le préfixe `=` est obligatoire pour que n8n évalue les {{ ... }} du prompt.
const ai = w.nodes.find(n => n.name === 'Sara (AI Agent)');
ai.parameters.options.systemMessage = '=' + SARA_SYSTEM_PROMPT;

// 4d) OUTIL mark_lead_qualified = SOURCE UNIQUE (scoring 0-100 + résumé + superficie + nom/rappel).
//     Liaison par TABLEAU -> robuste aux virgules dans le résumé / le nom.
const tool = w.nodes.find(n => n.name === 'Marquer lead qualifié');
if (tool) {
  tool.parameters.toolDescription = SARA_TOOL.description;
  tool.parameters.query = SARA_TOOL.query;
  tool.parameters.options = tool.parameters.options || {};
  tool.parameters.options.queryReplacement = SARA_TOOL.queryReplacement;
}

// 4b) Wider memory window so older answers don't fall out of context on longer chats.
const mem = w.nodes.find(n => n.name && n.name.includes('Mémoire'));
if (mem) mem.parameters.contextWindowLength = 30;

// 4c) Stronger brain for Wolof comprehension (Haiku understood it poorly and invented meaning).
//     MODEL env lets you dial cost/quality: claude-opus-4-8 (best wolof) | claude-sonnet-4-6 | claude-haiku-4-5.
const MODEL = process.env.MODEL || 'claude-sonnet-4-6'; // opus-4-8 refuse la clé Sara credit + déprécie temperature
const model = w.nodes.find(n => n.type === '@n8n/n8n-nodes-langchain.lmChatAnthropic');
if (model) {
  if (model.parameters.model && typeof model.parameters.model === 'object') {
    model.parameters.model.value = MODEL;            // resourceLocator {__rl, mode, value, cachedResultName}
    model.parameters.model.cachedResultName = MODEL;
  } else {
    model.parameters.model = MODEL;                  // plain string fallback
  }
  const oldName = model.name;
  const newName = 'Modèle Claude';
  if (oldName !== newName) {
    model.name = newName;
    if (w.connections[oldName]) { w.connections[newName] = w.connections[oldName]; delete w.connections[oldName]; }
  }
}

// 5) Send via 360dialog Cloud API (inline D360-API-KEY header; no phone_number_id in URL).
const send = w.nodes.find(n => n.name === 'Envoyer la réponse WhatsApp');
send.parameters = {
  method: 'POST',
  url: 'https://waba-v2.360dialog.io/messages',
  sendHeaders: true,
  headerParameters: { parameters: [{ name: 'D360-API-KEY', value: D360 }] },
  sendBody: true,
  specifyBody: 'json',
  jsonBody: '={\n  "messaging_product": "whatsapp",\n  "recipient_type": "individual",\n  "to": "{{ $(\'Extraire le message\').item.json.from }}",\n  "type": "text",\n  "text": { "body": {{ JSON.stringify($(\'Sara (AI Agent)\').item.json.output) }} }\n}',
  options: {}
};
delete send.credentials;
send.notes = 'Envoi via 360dialog Cloud API (waba-v2). Header D360-API-KEY inline.';

// 6) AUDIO BRANCH (voice notes, Wolof): text -> as before ; audio -> download from 360dialog -> ElevenLabs Scribe -> feed text to Sara.
// "Extraire le message" becomes the convergence node for BOTH text and audio. It reads the webhook
// via .first() (stable across both branches) and picks text.body OR the transcription.
const WH = "$('Webhook Messages (POST)').first().json.body.entry[0].changes[0].value";
const extract = w.nodes.find(n => n.name === 'Extraire le message');
extract.parameters.assignments.assignments = [
  { id: 'a1', name: 'phone_number_id', type: 'string', value: `={{ ${WH}.metadata.phone_number_id }}` },
  { id: 'a2', name: 'from', type: 'string', value: `={{ ${WH}.messages[0].from }}` },
  { id: 'a3', name: 'text', type: 'string', value: `={{ ${WH}.messages[0].type === 'text' ? ${WH}.messages[0].text.body : $('Transcription (ElevenLabs)').first().json.text }}` },
  { id: 'a4', name: 'profile_name', type: 'string', value: `={{ ${WH}.contacts?.[0]?.profile?.name || '' }}` },
  { id: 'a5', name: 'wa_message_id', type: 'string', value: `={{ ${WH}.messages[0].id }}` },
];

const ifAudio = {
  id: 'if-audio', name: 'Est un vocal ?', type: 'n8n-nodes-base.if', typeVersion: 2, position: [-128, 540],
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 1 }, combinator: 'and',
    conditions: [{ id: 'c-audio', leftValue: '={{ $json.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.type }}', rightValue: 'audio', operator: { type: 'string', operation: 'equals' } }] }, options: {} },
  notes: 'Branche vocale : on traite les messages audio (wolof). Le reste (image, statut...) part dans Ignorer.',
};
const mediaUrl = {
  id: 'media-url', name: 'Média : obtenir URL', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [80, 540],
  parameters: { method: 'GET', url: `=https://waba-v2.360dialog.io/{{ ${WH}.messages[0].audio.id }}`,
    sendHeaders: true, headerParameters: { parameters: [{ name: 'D360-API-KEY', value: D360 }] }, options: {} },
  notes: 'Etape 1 du download media 360dialog : media_id -> JSON contenant une url lookaside.',
};
const mediaDl = {
  id: 'media-dl', name: 'Média : télécharger', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [280, 540],
  parameters: { method: 'GET', url: "={{ $json.url.replace('https://lookaside.fbsbx.com', 'https://waba-v2.360dialog.io') }}",
    sendHeaders: true, headerParameters: { parameters: [{ name: 'D360-API-KEY', value: D360 }] },
    options: { response: { response: { responseFormat: 'file', outputPropertyName: 'data' } } } },
  notes: 'Etape 2 : host reecrit en waba-v2.360dialog.io + cle D360 -> binaire audio (champ binaire data).',
};
const stt = {
  id: 'stt-eleven', name: 'Transcription (ElevenLabs)', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [480, 540],
  parameters: { method: 'POST', url: 'https://api.elevenlabs.io/v1/speech-to-text',
    sendHeaders: true, headerParameters: { parameters: [{ name: 'xi-api-key', value: EL }] },
    sendBody: true, contentType: 'multipart-form-data',
    bodyParameters: { parameters: [
      { name: 'model_id', value: 'scribe_v1' },
      { name: 'language_code', value: 'wol' },
      { parameterType: 'formBinaryData', name: 'file', inputDataFieldName: 'data' },
    ] }, options: {} },
  notes: 'Scribe force en wolof (langue dominante des vocaux). Renvoie .text -> injecte dans Extraire le message.',
};
w.nodes.push(ifAudio, mediaUrl, mediaDl, stt);

// Rewire: text? false -> audio? ; audio? true -> media chain -> Extraire le message ; audio? false -> Ignorer.
w.connections['Est un message texte ?'] = { main: [
  [{ node: 'Extraire le message', type: 'main', index: 0 }],
  [{ node: 'Est un vocal ?', type: 'main', index: 0 }],
] };
w.connections['Est un vocal ?'] = { main: [
  [{ node: 'Média : obtenir URL', type: 'main', index: 0 }],
  [{ node: 'Ignorer (statut/non-texte)', type: 'main', index: 0 }],
] };
w.connections['Média : obtenir URL'] = { main: [[{ node: 'Média : télécharger', type: 'main', index: 0 }]] };
w.connections['Média : télécharger'] = { main: [[{ node: 'Transcription (ElevenLabs)', type: 'main', index: 0 }]] };
w.connections['Transcription (ElevenLabs)'] = { main: [[{ node: 'Extraire le message', type: 'main', index: 0 }]] };

// 7) VOICE REPLY branch (OFF par defaut — Sara repond en TEXTE uniquement). Mettre VOICE_REPLY=1 pour re-activer les notes vocales.
if (process.env.VOICE_REPLY === '1') {
const TTS_URL = process.env.TTS_URL || 'http://172.16.2.1:5005/tts';
const WHV = "$('Webhook Messages (POST)').first().json.body.entry[0].changes[0].value";

const ifVoiceReply = {
  id: 'if-voice-reply', name: 'Réponse vocale ?', type: 'n8n-nodes-base.if', typeVersion: 2, position: [2000, 320],
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 1 }, combinator: 'and',
    conditions: [{ id: 'c-vr', leftValue: `={{ ${WHV}.messages[0].type }}`, rightValue: 'audio', operator: { type: 'string', operation: 'equals' } }] }, options: {} },
  notes: 'Si le client a envoye un vocal, on lui repond aussi en note vocale wolof.',
};
const ttsNode = {
  id: 'tts-wolof', name: 'TTS wolof', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [2200, 220],
  parameters: { method: 'POST', url: TTS_URL,
    sendBody: true, specifyBody: 'json',
    jsonBody: "={ \"text\": {{ JSON.stringify($('Sara (AI Agent)').item.json.output) }} }",
    options: { response: { response: { responseFormat: 'file', outputPropertyName: 'data' } } } },
  notes: 'Appelle le service SpeechT5 wolof sur le VPS -> renvoie un binaire ogg/opus (champ data).',
};
const uploadNode = {
  id: 'tts-upload', name: 'Upload note vocale (360dialog)', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [2400, 220],
  parameters: { method: 'POST', url: 'https://waba-v2.360dialog.io/media',
    sendHeaders: true, headerParameters: { parameters: [{ name: 'D360-API-KEY', value: D360 }] },
    sendBody: true, contentType: 'multipart-form-data',
    bodyParameters: { parameters: [
      { name: 'messaging_product', value: 'whatsapp' },
      { parameterType: 'formBinaryData', name: 'file', inputDataFieldName: 'data' },
    ] }, options: {} },
  notes: 'Upload de la note vocale vers 360dialog -> renvoie un media id.',
};
const sendVoiceNode = {
  id: 'tts-send', name: 'Envoyer note vocale', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [2600, 220],
  parameters: { method: 'POST', url: 'https://waba-v2.360dialog.io/messages',
    sendHeaders: true, headerParameters: { parameters: [{ name: 'D360-API-KEY', value: D360 }] },
    sendBody: true, specifyBody: 'json',
    jsonBody: `={\n  "messaging_product": "whatsapp",\n  "to": "{{ ${WHV}.messages[0].from }}",\n  "type": "audio",\n  "audio": { "id": "{{ $('Upload note vocale (360dialog)').item.json.id }}" }\n}`,
    options: {} },
  notes: 'Envoie la note vocale au client (type audio + media id).',
};
w.nodes.push(ifVoiceReply, ttsNode, uploadNode, sendVoiceNode);

w.connections['Envoyer la réponse WhatsApp'] = { main: [[{ node: 'Réponse vocale ?', type: 'main', index: 0 }]] };
w.connections['Réponse vocale ?'] = { main: [
  [{ node: 'TTS wolof', type: 'main', index: 0 }],
  [],
] };
w.connections['TTS wolof'] = { main: [[{ node: 'Upload note vocale (360dialog)', type: 'main', index: 0 }]] };
w.connections['Upload note vocale (360dialog)'] = { main: [[{ node: 'Envoyer note vocale', type: 'main', index: 0 }]] };
}

const body = JSON.stringify({
  name: w.name,
  nodes: w.nodes,
  connections: w.connections,
  settings: { executionOrder: (w.settings && w.settings.executionOrder) || 'v1' },
});

(async () => {
  const put = await fetch(`${API}/workflows/${w.id}`, {
    method: 'PUT',
    headers: { 'X-N8N-API-KEY': KEY, 'Content-Type': 'application/json' },
    body,
  });
  console.log('PUT status:', put.status, put.ok ? 'OK' : (await put.text()).slice(0, 300));
  if (put.ok) {
    const act = await fetch(`${API}/workflows/${w.id}/activate`, { method: 'POST', headers: { 'X-N8N-API-KEY': KEY } });
    console.log('ACTIVATE:', act.status, 'active:', (await act.json()).active);
  }
  console.log('ALLOWLIST in effect:', ALLOWLIST);
})();
