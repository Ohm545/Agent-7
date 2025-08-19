import express from 'express';
import axios from 'axios';
import { fileURLToPath } from "url";
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, 'public')));
const referencePath = path.join(__dirname, 'DSA_Konva_Reference.txt');
const referenceText = fs.readFileSync(referencePath, 'utf-8');
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
function cleanText(aiResponse) {
  return aiResponse
    .replace(/\*\*/g, '')   
    .replace(/\*/g, '')  
    .replace(/#+/g, '')    
    .replace(/`/g, '')      
    .trim();
}
async function getResponse(problem) {
    const prompt = `
You are an expert in algorithms, data structures, and data visualization using Konva + GSAP.
Use the following reference text as your primary guide:

${referenceText}

**Important Output Rules**:
1. Return ONLY the JavaScript code, without any markdown syntax (no \`\`\`javascript or \`\`\`)
2. Do not include any explanations, comments about the code, or additional text
3. The code must be immediately executable when appended to a script tag
4. Always use: container: document.getElementById('container') for the Konva stage
5. Include these exact variable names:
   - const stage = new Konva.Stage(...)
   - const layer = new Konva.Layer()
6. Ensure all animations use gsap.globalTimeline
7. Don't include any console.log statements

**Visualization Requirements**:
1. Create all nodes and edges first
2. Then animate the algorithm steps
3. Use the standard functions from the reference:
   - createNode()
   - createEdge()
   - animateNodeHighlight()
   - animateEdgeHighlight()

Problem: ${problem}
`;

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });
    const response = await model.generateContent([prompt]);
    return response.response.text();
}
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});
app.post("/getcode", async (req, res) => {
    const { problem, language } = req.body;
    console.log(problem);
    console.log(language);
    try {
        const prompt = `
You are an expert in algorithms and data visualization. 
User provides: ${problem} in ${language}

Your task:
[ALGORITHM] - provide the code in ${language}
[APPROACH] - explain approach step-by-step
[REAL_LIFE_APPLICATIONS] - give real-life examples with explanation
        `;
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });
        const response = await model.generateContent([prompt]);
        let result = cleanText(response.response.text());
        res.json({ result });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to generate code" });
    }
});
app.post("/problem", async (req, res) => {
    const { problem } = req.body;
    try {
        const ans = await getResponse(problem);
        let cleanAns = cleanText(ans);
        res.json({ answer: cleanAns });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to generate response" });
    }
});

app.listen(3000, () => console.log("Server running on http://localhost:3000"));