import type { StatutsAnalysis } from '@/types';

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const CLAUDE_MODEL = 'claude-sonnet-4-20250514';

const EXTRACTION_PROMPT = `Analyse ces statuts d'entreprise et extrait les informations suivantes en JSON.
Réponds UNIQUEMENT avec le JSON, sans texte avant ou après.

{
  "capital": {
    "montant": number,
    "devise": "EUR",
    "nombre_actions": number,
    "valeur_nominale": number,
    "date_modification": "YYYY-MM-DD" ou null
  },
  "droits_vote": {
    "theoriques": number,
    "exercables": number,
    "droits_doubles": {
      "existe": boolean,
      "conditions": "string décrivant les conditions" ou null
    }
  },
  "seuils_franchissement": {
    "legaux": ["5%", "10%", "15%", "20%", "25%", "30%", "33.33%", "50%", "66.66%", "90%", "95%"],
    "statutaires": [
      {
        "seuil": "X%",
        "obligation": "description de l'obligation",
        "article_statuts": "Article X"
      }
    ]
  },
  "date_document": "YYYY-MM-DD" ou null,
  "confidence_score": number entre 0 et 1
}

Instructions:
- Si une information n'est pas trouvée, utilise null pour les strings/dates et 0 pour les nombres
- Pour les seuils statutaires, inclus TOUS les seuils mentionnés dans les statuts
- Le confidence_score reflète ta certitude globale sur l'extraction (0.95 si tout est clair, plus bas si incertitudes)
- Les droits de vote théoriques = nombre total d'actions
- Les droits de vote exerçables = théoriques - actions privées de droit de vote
- Cherche les clauses sur les droits de vote doubles (souvent liés à la durée de détention)`;

export async function analyzeStatutsWithClaude(pdfContent: string | Buffer): Promise<StatutsAnalysis> {
  console.log('[claude] analyzeStatutsWithClaude called');

  if (!ANTHROPIC_API_KEY) {
    console.error('[claude] ANTHROPIC_API_KEY is not configured');
    throw new Error('ANTHROPIC_API_KEY is not configured');
  }
  console.log('[claude] API key present, length:', ANTHROPIC_API_KEY.length);

  // Convert Buffer to base64 if needed
  const base64Content = Buffer.isBuffer(pdfContent)
    ? pdfContent.toString('base64')
    : Buffer.from(pdfContent).toString('base64');

  console.log('[claude] PDF base64 length:', base64Content.length);
  console.log('[claude] Calling Anthropic API with model:', CLAUDE_MODEL);

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: base64Content,
              },
            },
            {
              type: 'text',
              text: EXTRACTION_PROMPT,
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error('Claude API error:', response.status, errorData);
    throw new Error(`Claude API error: ${response.status} - ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();

  // Extract the text content from Claude's response
  const textContent = data.content?.find((c: { type: string }) => c.type === 'text');
  if (!textContent?.text) {
    throw new Error('No text response from Claude');
  }

  // Parse the JSON response
  try {
    // Remove markdown code blocks if present
    let jsonText = textContent.text.trim();
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.slice(7);
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.slice(3);
    }
    if (jsonText.endsWith('```')) {
      jsonText = jsonText.slice(0, -3);
    }
    jsonText = jsonText.trim();

    console.log('[claude] Parsing JSON response...');
    const analysis = JSON.parse(jsonText) as StatutsAnalysis;
    console.log('[claude] Parse successful, confidence:', analysis.confidence_score);
    return analysis;
  } catch (parseError) {
    console.error('Failed to parse Claude response:', textContent.text);
    throw new Error('Failed to parse extraction results');
  }
}

export async function analyzeStatutsFromText(text: string): Promise<StatutsAnalysis> {
  if (!ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured');
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: `${EXTRACTION_PROMPT}\n\nVoici le contenu des statuts:\n\n${text}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error('Claude API error:', response.status, errorData);
    throw new Error(`Claude API error: ${response.status} - ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();

  const textContent = data.content?.find((c: { type: string }) => c.type === 'text');
  if (!textContent?.text) {
    throw new Error('No text response from Claude');
  }

  try {
    const analysis = JSON.parse(textContent.text) as StatutsAnalysis;
    return analysis;
  } catch (parseError) {
    console.error('Failed to parse Claude response:', textContent.text);
    throw new Error('Failed to parse extraction results');
  }
}
