const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
const config = require('./config.json');

const client = new Anthropic();

const EXTRACTION_PROMPT = `You are an invoice data extraction system. Analyze this invoice image and respond ONLY with valid JSON.

First, assess if the image is a clear, readable invoice. If it's blurry, too dark, cut off, or not an invoice at all, respond with:
{"status": "rejected", "message": "Invoice is not clear. Please upload a clearer image."}

If the image IS a clear invoice, extract the following data and respond with:
{
  "status": "accepted",
  "company_name": "The company name on the invoice",
  "invoice_number": "The invoice number",
  "items": [
    {
      "description": "Item description",
      "quantity": 1,
      "unit_price": 100.00,
      "amount": 100.00
    }
  ],
  "total_amount": 100.00
}

Rules:
- Extract ALL line items from the invoice
- If quantity or price is unclear, estimate from context
- company_name should be the vendor/seller name
- invoice_number should be any reference/invoice/bill number found
- Amounts should be numbers, not strings
- Respond ONLY with JSON, no other text`;

async function processInvoice(imagePath) {
  const imageBuffer = fs.readFileSync(imagePath);
  const base64Image = imageBuffer.toString('base64');

  const ext = imagePath.toLowerCase();
  let mediaType = 'image/jpeg';
  if (ext.endsWith('.png')) mediaType = 'image/png';
  else if (ext.endsWith('.webp')) mediaType = 'image/webp';

  const response = await client.messages.create({
    model: config.claude.model,
    max_tokens: config.claude.max_tokens,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType,
              data: base64Image
            }
          },
          {
            type: 'text',
            text: EXTRACTION_PROMPT
          }
        ]
      }
    ]
  });

  const textContent = response.content.find(c => c.type === 'text');
  if (!textContent) {
    throw new Error('No text response from Claude');
  }

  let rawText = textContent.text.trim();

  // Extract JSON from markdown code blocks if present
  const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    rawText = jsonMatch[1].trim();
  }

  const parsed = JSON.parse(rawText);

  // Apply business logic: SKN Industries = DEBIT, else CREDIT
  if (parsed.status === 'accepted') {
    if (parsed.company_name && parsed.company_name.toLowerCase().includes('skn industries')) {
      parsed.transaction_type = 'DEBIT';
    } else {
      parsed.transaction_type = 'CREDIT';
    }
  }

  return parsed;
}

module.exports = { processInvoice };
