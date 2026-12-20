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
