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
