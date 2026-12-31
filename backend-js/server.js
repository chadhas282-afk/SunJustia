const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { Pool } = require('pg');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { marked } = require('marked');
const htmlPdf = require('html-pdf-node');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const DATABASE_URL = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/sunjustia";
const pool = new Pool({
  connectionString: DATABASE_URL
});

async function setupDatabase() {
  try {
    const client = await pool.connect();
    await client.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
    
    await client.query(`
      DO $$ BEGIN
        CREATE TYPE user_role AS ENUM ('CLIENT', 'LAWYER', 'JUDGE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await client.query(`
      DO $$ BEGIN
        CREATE TYPE doc_type AS ENUM ('AFFIDAVIT', 'RENT_AGREEMENT', 'LEGAL_NOTICE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          name VARCHAR,
          email VARCHAR UNIQUE,
          password_hash VARCHAR,
          role user_role
      );
      CREATE TABLE IF NOT EXISTS cases (
          id SERIAL PRIMARY KEY,
          client_id INTEGER REFERENCES users(id),
          lawyer_id INTEGER REFERENCES users(id),
          title VARCHAR,
          description TEXT,
          status VARCHAR DEFAULT 'OPEN'
      );
      CREATE TABLE IF NOT EXISTS legal_documents (
          id SERIAL PRIMARY KEY,
          case_id INTEGER REFERENCES cases(id),
          doc_type doc_type,
          content TEXT,
          generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS indian_law_embeddings (
          id SERIAL PRIMARY KEY,
          act_name VARCHAR,
          section_number VARCHAR,
          title VARCHAR,
          raw_text TEXT,
          embedding vector(768)
      );
    `);
    client.release();
    console.log("Database tables checked/created successfully.");
  } catch (err) {
    console.error("Warning: Could not connect to database or create tables. Check your DATABASE_URL. Error:", err.message);
  }
}
setupDatabase();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.FREE_AI_API_KEY;
const isValidKey = GEMINI_API_KEY && !GEMINI_API_KEY.startsWith("AQ.") && GEMINI_API_KEY.length > 20;
const genAI = isValidKey ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

const LEGAL_KNOWLEDGE_BASE = [
  {
    keywords: ["cheat", "fraud", "scam", "money", "transaction", "bank", "online", "crypto", "upi", "dhokhadhadi", "paisa"],
    category: "Financial Fraud & Cheating",
    sections: [
      {
        bns_section: "Section 318, BNS (2023)",
        ipc_section: "Section 420, IPC (1860)",
        change_explanation: "Cheating and dishonestly inducing delivery of property. BNS 2023 modernizes penalties and specifically encompasses digital financial transactions and electronic deceit."
      },
      {
        bns_section: "Section 316, BNS (2023)",
        ipc_section: "Section 405/406, IPC (1860)",
        change_explanation: "Criminal breach of trust. Enhanced punishment and mandatory electronic record admissibility under Section 61 of Bharatiya Sakshya Adhiniyam (BSA)."
      },
      {
        bns_section: "Section 66D, IT Act 2000",
        ipc_section: "Section 419, IPC (1860)",
        change_explanation: "Cheating by personation using computer resource. Invoked alongside BNS Section 319 for impersonation and cyber-enabled deception."
      }
    ],
    advice_en: "1. Immediately file a cyber complaint on the National Cyber Crime Reporting Portal (cybercrime.gov.in) or dial 1930 within the golden hour to freeze suspect bank accounts.\n2. Preserve digital evidence: bank statements, transaction IDs, WhatsApp/email communications, and screenshot timestamps.\n3. File a formal written complaint with the local Cyber Crime Police Station requesting an FIR under Section 318 of BNS, 2023.\n4. Send a formal legal notice to the accused demanding immediate restitution of the defrauded sum within 15 days.",
    advice_hi: "1. तुरंत राष्ट्रीय साइबर अपराध पोर्टल (cybercrime.gov.in) पर शिकायत दर्ज करें या संदिग्ध बैंक खातों को फ्रीज करवाने के लिए हेल्पलाइन 1930 पर कॉल करें।\n2. सभी डिजिटल सबूत सुरक्षित रखें: बैंक स्टेटमेंट, यूटीआई/लेनदेन संदर्भ संख्या, चैट/ईमेल और स्क्रीनशॉट।\n3. भारतीय न्याय संहिता (BNS), 2023 की धारा 318 के तहत एफआईआर (FIR) दर्ज कराने के लिए स्थानीय साइबर पुलिस स्टेशन में लिखित आवेदन दें।\n4. आरोपी को 15 दिनों के भीतर राशि वापस लौटाने का कानूनी नोटिस (Legal Notice) भिजवाएं।"
  },
  {
    keywords: ["theft", "stolen", "robbery", "chori", "loot", "phone", "vehicle", "car", "bike"],
    category: "Theft & Extortion",
    sections: [
      {
        bns_section: "Section 303(2), BNS (2023)",
        ipc_section: "Section 379, IPC (1860)",
        change_explanation: "Punishment for theft. BNS introduces community service as a sentencing alternative for first-time petty theft where stolen value is under Rs. 5,000 upon restitution."
      },
      {
        bns_section: "Section 305, BNS (2023)",
        ipc_section: "Section 380, IPC (1860)",
        change_explanation: "Theft in dwelling house or means of transport. Aggravated circumstances are codified with standardized imprisonment."
      }
    ],
    advice_en: "1. File an immediate e-FIR or visit the nearest police station under whose jurisdiction the incident occurred under Section 303 of BNS, 2023.\n2. Obtain a stamped copy of the FIR / Zero-FIR and General Diary (GD) entry for insurance and investigation purposes.\n3. In case of mobile/vehicle theft, block the IMEI via CEIR portal and notify your telecom/insurance provider promptly.",
    advice_hi: "1. निकटतम पुलिस थाने में BNS 2023 की धारा 303 के तहत तत्काल ई-एफआईआर या लिखित एफआईआर दर्ज कराएं।\n2. बीमा क्लेम और कानूनी रिकॉर्ड के लिए एफआईआर की प्रमाणित प्रति और जीडी (GD) नंबर प्राप्त करें।\n3. मोबाइल चोरी की स्थिति में CEIR पोर्टल के जरिए IMEI ब्लॉक करवाएं और दूरसंचार सेवा प्रदाता को सूचित करें।"
  },
  {
    keywords: ["beat", "assault", "fight", "hit", "injury", "hurt", "attack", "marpeet", "chot", "dhamki", "threat"],
    category: "Hurt & Criminal Intimidation",
    sections: [
      {
        bns_section: "Section 115, BNS (2023)",
        ipc_section: "Section 323, IPC (1860)",
        change_explanation: "Voluntarily causing hurt. Restructured under Chapter VI of BNS focusing on offences against the human body."
      },
      {
        bns_section: "Section 351, BNS (2023)",
        ipc_section: "Section 503/506, IPC (1860)",
        change_explanation: "Criminal intimidation. Clearly distinguishes simple intimidation from threats causing fear of grievous hurt or death."
      }
    ],
    advice_en: "1. Seek immediate medical attention and obtain a Medico-Legal Certificate (MLC) from a government or registered hospital to document physical injuries.\n2. Report the incident to the local police station to register an FIR under Section 115 & Section 351 of BNS, 2023.\n3. Preserve witness testimonies, CCTV footage from nearby establishments, and photographic records of injuries.",
    advice_hi: "1. तुरंत नजदीकी सरकारी या मान्यता प्राप्त अस्पताल में मेडिकल जांच करवाएं और मेडिको-लीगल सर्टिफिकेट (MLC) प्राप्त करें।\n2. BNS 2023 की धारा 115 एवं धारा 351 के अंतर्गत नजदीकी पुलिस थाने में तत्काल प्राथमिकी (FIR) दर्ज करवाएं।\n3. चोटों के फोटोग्राफ, आसपास के सीसीटीवी फुटेज और चश्मदीद गवाहों के बयान सुरक्षित रखें।"
  },
  {
    keywords: ["rent", "tenant", "landlord", "evict", "lease", "agreement", "deposit", "makan", "kiraya"],
    category: "Tenancy & Property Disputes",
    sections: [
      {
        bns_section: "Section 329, BNS (2023)",
        ipc_section: "Section 441/447, IPC (1860)",
        change_explanation: "Criminal trespass and unlawful retention of property. Distinguishes civil tenancy default from criminal trespass."
      },
      {
        bns_section: "Transfer of Property Act, 1882 (Sec 106)",
        ipc_section: "Civil Law Remedy",
        change_explanation: "Governs statutory notice for termination of monthly tenancy and formal eviction procedures before Rent Control Court."
      }
    ],
    advice_en: "1. Review the existing executed Lease/Rent Agreement and clauses regarding notice period, lock-in duration, and security deposit return.\n2. Send a formal Legal Notice through an advocate under Section 106 of the Transfer of Property Act, giving 15 to 30 days to remedy the breach.\n3. If unresolved, file an Eviction Petition or Summary Suit before the competent Rent Authority / Civil Court having territorial jurisdiction.",
    advice_hi: "1. किराएदारी अनुबंध (Rent Agreement) के नियमों, नोटिस अवधि और सिक्योरिटी डिपॉजिट की शर्तों की समीक्षा करें।\n2. ट्रांसफर ऑफ प्रॉपर्टी एक्ट की धारा 106 के तहत 15-30 दिनों का समय देते हुए वकील के माध्यम से विधिवत कानूनी नोटिस भेजें।\n3. समाधान न होने पर सक्षम रेंट ट्रिब्यूनल या सिविल कोर्ट में बेदखली याचिका (Eviction Petition) दायर करें।"
  }
];

function getFallbackLegalAnalysis(query) {
  const qLower = (query || "").toLowerCase();
  
  let matched = LEGAL_KNOWLEDGE_BASE.find(item => 
    item.keywords.some(kw => qLower.includes(kw))
  );

  if (!matched) {
    matched = LEGAL_KNOWLEDGE_BASE[0];
  }

  const adviceText = `### Legal Analysis & Strategic Guidance (कानूनी विश्लेषण एवं सलाह)

**English:**
${matched.advice_en}

---

**हिंदी (Hindi):**
${matched.advice_hi}`;

  return {
    advice: adviceText,
    applicable_sections: matched.sections
  };
}

async function getEmbedding(text) {
  if (!genAI) {
    return Array(768).fill(0.0);
  }
  try {
    const model = genAI.getGenerativeModel({ model: "text-embedding-004" });
    const result = await model.embedContent(text);
    const embedding = result.embedding.values;
    if (embedding.length > 768) {
       return embedding.slice(0, 768);
    }
    return embedding;
  } catch (e) {
    console.error(`Warning: Failed to generate embedding: ${e.message}`);
    return Array(768).fill(0.0);
  }
}

async function consultLegalAI(query, context) {
  if (genAI) {
    const prompt = `
    You are an expert Indian Legal Advisor and Dual-Mapping Legal Scholar. You are SunJustia, an AI legal assistant.
    Based on the following relevant sections from Indian Law:
    ${context}
    
    1. Detect the input language (Hindi, Hinglish, or English) of the query: "${query}"
    2. Provide clear, professional legal advice and next steps. The advice MUST be bilingual (Hindi and English).
    3. Identify the applicable sections. For each section, provide the new section under Bhartiya Nyaya Sanhita (BNS, 2023), the corresponding old section under the Indian Penal Code (IPC, 1860) for historical reference, and a brief explanation of what changed.
    
    Respond STRICTLY in JSON format with two keys:
    1. "advice": Detailed bilingual advice string.
    2. "applicable_sections": A list of objects, each containing:
       - "bns_section": (String) The new BNS section
       - "ipc_section": (String) The old IPC section
       - "change_explanation": (String) Brief explanation of changes
    `;

    const candidateModels = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-2.5-flash"];
    for (const modelName of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: "application/json" } });
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();
        return JSON.parse(text);
      } catch (e) {
        console.warn(`Attempt with ${modelName} failed: ${e.message}`);
      }
    }
  }

  return getFallbackLegalAnalysis(query);
}

function getFallbackDocumentDraft(docType, caseFacts) {
  const currentDate = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
  
  if (docType === "AFFIDAVIT") {
    return `# BEFORE THE COMPETENT AUTHORITY / NOTARY PUBLIC

## GENERAL AFFIDAVIT

I, the Deponent, having permanent residence at the address disclosed hereunder, do hereby solemnly affirm and declare on oath as under:

1. **Identity & Competence:** That I am an adult citizen of India, sound of mind, and fully competent to make and depose this affidavit.
2. **Statement of Material Facts:**
   > "${caseFacts}"
3. **Truthfulness:** That the facts stated above are true and correct to the best of my personal knowledge, belief, and information, and nothing material has been concealed or misrepresented herein.
4. **Legal Recourse:** That this affidavit is executed for presenting before the concerned statutory, judicial, or administrative authority for all legal intents and purposes.

---

### VERIFICATION

Verified at ____________ on this **${currentDate}** that the contents of paragraphs 1 to 4 of this affidavit are true, correct, and binding upon me.

<br/><br/>
**DEPONENT**

*Solemnly affirmed before me on the date and place mentioned above.*
<br/>
**ADVOCATE / NOTARY PUBLIC**

---
*Disclaimer: Generated by SunJustia AI Legal Assistant for informational draft purposes only. Must be signed and attested before a certified Notary Public.*`;
  }

  if (docType === "RENT_AGREEMENT") {
    return `# RESIDENTIAL LEASE & RENT AGREEMENT

This Agreement is made and entered into on this **${currentDate}** at ____________ by and between:

**THE LESSOR / LANDLORD:**
Party of the First Part, lawful owner of the premises.

**AND**

**THE LESSEE / TENANT:**
Party of the Second Part.

### RECITALS & CASE SPECIFICS:
${caseFacts}

### TERMS AND CONDITIONS:
1. **Tenancy Period:** The tenancy is granted for an initial term of 11 (Eleven) months commencing from today.
2. **Monthly Rent & Security Deposit:** The Lessee agrees to pay the mutually settled monthly rent on or before the 7th of each English calendar month, and has deposited interest-free refundable security deposit.
3. **Usage:** The premises shall be utilized exclusively for lawful residential purposes.
4. **Maintenance & Utility:** Water and electricity charges shall be borne by the Lessee according to meter readings.
5. **Termination:** Either party may terminate this agreement by serving one month's prior written notice.

**IN WITNESS WHEREOF**, the parties have signed and executed this agreement on the date first written above.

<br/>
**LESSOR (Landlord)** &emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp; **LESSEE (Tenant)**

**WITNESS 1:** ______________________ &emsp;&emsp; **WITNESS 2:** ______________________

---
*Disclaimer: AI-generated template for reference. Standard stamp duty and registration under relevant State Tenancy Act apply.*`;
  }

  return `# LEGAL NOTICE

**REGISTERED A.D. / SPEED POST / LEGAL NOTICE**

**Date:** ${currentDate}

**To,**
The Addressee / Opposite Party,
Address: __________________________________

**Sub:** Formal Legal Notice for Redressal and Compliance.

**Dear Sir / Madam,**

Under instructions from and on behalf of my client, I hereby serve upon you this formal Legal Notice setting out the following grievances:

### STATEMENT OF FACTS:
1. My client states that:
   > "${caseFacts}"
2. That by doing the aforesaid acts or failing to perform your obligations, you have caused severe financial loss, mental harassment, and legal injury to my client.
3. That your conduct attracts civil liabilities as well as penal provisions under the relevant sections of the **Bhartiya Nyaya Sanhita (BNS), 2023**.

### DEMAND:
You are hereby called upon to comply with the rightful demands of my client and rectify the default within **15 (Fifteen) days** from the receipt of this notice, failing which my client has given me strict instructions to initiate appropriate Civil and Criminal proceedings against you before the Court of competent jurisdiction, solely at your risk, cost, and consequences.

A copy of this notice has been preserved in our records for necessary judicial proceedings.

Yours faithfully,

<br/>
**Advocate for the Client**
Bar Council Registration No.: ____________
Office Address: ___________________________

---
*Disclaimer: Generated by SunJustia Legal Aid Suite for reference. Consult an enrolled Advocate for formal court filings.*`;
}

async function draftLegalDocument(docType, caseFacts) {
  if (genAI) {
    const prompt = `
    You are an expert Indian Legal Drafter.
    Draft a professional '${docType}' based on the following case facts:
    "${caseFacts}"
    
    Requirements:
    - Regardless of the input language (Hindi, Hinglish, English), the output document MUST be written entirely in formal English, appropriate for Indian courts and legal proceedings.
    - Format the document beautifully using Markdown.
    - Ensure a mandatory disclaimer is appended at the very end stating this is AI-generated and not a substitute for formal legal counsel.
    `;
    
    const candidateModels = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-2.5-flash"];
    for (const modelName of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
      } catch (e) {
        console.warn(`Draft attempt with ${modelName} failed: ${e.message}`);
      }
    }
  }

  return getFallbackDocumentDraft(docType, caseFacts);
}

const FRONTEND_DIST = path.resolve(__dirname, '../frontend/dist');
const FRONTEND_INDEX = path.join(FRONTEND_DIST, 'index.html');
const hasFrontendDist = fs.existsSync(FRONTEND_INDEX);

app.get('/api/health', (req, res) => {
  res.json({ status: "ok", message: "Welcome to SunJustia Unified API" });
});

if (hasFrontendDist) {
  app.use(express.static(FRONTEND_DIST));
} else {
  app.get('/', (req, res) => {
    res.json({ message: "Welcome to SunJustia Unified API" });
  });
}

app.post('/api/v1/legal/consult', async (req, res) => {
  try {
    const { query } = req.body;
    let contextStr = "Provide general Indian Legal advice.";
    
    try {
      const queryEmbedding = await getEmbedding(query);
      if (queryEmbedding && queryEmbedding.some(v => v !== 0.0)) {
        const queryEmbeddingStr = `[${queryEmbedding.join(',')}]`;
        const { rows } = await pool.query(
          `SELECT act_name, section_number, raw_text 
           FROM indian_law_embeddings 
           ORDER BY embedding <-> $1 
           LIMIT 3`,
          [queryEmbeddingStr]
        );
        
        const contextParts = rows.map(r => `Act: ${r.act_name}, Section: ${r.section_number}, Text: ${r.raw_text}`);
        if (contextParts.length > 0) {
          contextStr = "\n---\n" + contextParts.join("\n---\n");
        }
      }
    } catch (e) {
      console.error(`Warning: Database search failed or empty: ${e.message}`);
      contextStr = "Provide general Indian Legal advice.";
    }

    const aiResponse = await consultLegalAI(query, contextStr);
    res.json({
      advice: aiResponse.advice || "No advice returned.",
      applicable_sections: aiResponse.applicable_sections || []
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ detail: `AI Service error: ${err.message}` });
  }
});

app.post('/api/v1/documents/draft', async (req, res) => {
  try {
    const { doc_type, case_facts } = req.body;
    const draftContent = await draftLegalDocument(doc_type, case_facts);
    res.json({ markdown_draft: draftContent });
  } catch (err) {
    console.error(err);
    res.status(500).json({ detail: `Failed to generate draft: ${err.message}` });
  }
});

app.post('/api/v1/documents/export-pdf', async (req, res) => {
  try {
    const { markdown_content } = req.body;
    
    const htmlContent = marked.parse(markdown_content);
    const htmlWrapper = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Helvetica, Arial, sans-serif; padding: 20px; font-size: 14px; }
          .header { text-align: center; font-size: 20px; font-weight: bold; margin-bottom: 20px; }
          .footer { text-align: center; font-size: 10px; font-style: italic; color: #555; position: fixed; bottom: 10px; width: 100%; }
          .signature { margin-top: 40px; }
          .signature .right { text-align: right; }
          .signature .left { text-align: left; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">SunJustia - Legal Draft</div>
        <div>${htmlContent}</div>
        <div class="signature">
          <div class="right">_______________________<br>Advocate Signature</div>
          <div class="left">_______________________<br>Verification Notary</div>
        </div>
      </body>
      </html>
    `;

    const file = { content: htmlWrapper };
    const options = { format: 'A4', margin: { top: '20px', bottom: '40px', left: '20px', right: '20px' } };
    
    const pdfBuffer = await htmlPdf.generatePdf(file, options);
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=draft.pdf');
    res.send(pdfBuffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ detail: `Failed to export PDF: ${err.message}` });
  }
});

if (hasFrontendDist) {
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/assets/')) {
      return res.sendFile(FRONTEND_INDEX);
    }
    next();
  });
}

const PORT = process.env.PORT || 8000;
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`SunJustia Unified Backend (JS) listening on port ${PORT}`);
  });
}

module.exports = app;