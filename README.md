# ResolveIQ 
### Experience-Based Customer Support Intelligence

ResolveIQ is an AI-powered customer support intelligence agent that learns from previous support experiences. Using **Hindsight persistent memory** and **Qwen3.8 & 
DeepSeek-V4.1 Flash**, it recalls historical issues, analyzes successful and unsuccessful resolutions, and generates evidence-based recommendations.

## Problem

Customer support teams repeatedly investigate similar problems, lose valuable troubleshooting history, and sometimes repeat previously unsuccessful solutions. Traditional AI assistants often lack the accumulated experience needed to make context-aware recommendations.

## Solution

ResolveIQ transforms previous support interactions into reusable organizational knowledge.

It remembers what happened, what actions were attempted, which solutions worked, and which failed — helping support teams make better-informed decisions over time.

## Key Features

- **Intelligent Ticket Analysis:** Classifies incoming issues and identifies important details.
- **Persistent Memory:** Uses Hindsight to retain and recall previous support experiences.
- **Evidence-Based Recommendations:** Compares current issues with historical cases.
- **Outcome Tracking:** Records verified resolutions and unsuccessful attempts.
- **Continuous Learning:** Makes newly confirmed experiences available to future investigations.
- **Memory Insights:** Identifies recurring problems and resolution patterns.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| Backend | Node.js |
| AI Model | Qwen3.8 |
| Memory System | Hindsight by Vectorize |
| Memory SDK | Hindsight TypeScript SDK |
| Deployment | AWS EC2, Nginx, PM2 |

## How It Works

1. **Submit:** A support representative submits a customer ticket.
2. **Analyze:** Qwen (LLM) identifies the issue category, priority, and relevant details.
3. **Recall:** Hindsight retrieves related historical experiences.
4. **Compare:** The agent evaluates previous successes, failures, and differences.
5. **Recommend:** Qwen (LLM) generates investigation steps and a suggested customer response.
6. **Verify:** A human representative records the actual resolution.
7. **Learn:** Hindsight retains the confirmed outcome for future investigations.

## Installation

### Prerequisites

- Node.js 20+
- npm
- LLM api key from AxForge or Groq
- Hindsight Cloud account and API key

### 1. Clone the Repository

    git clone https://github.com/anicli4/ResolveIQ.git
    cd ResolveIQ

### 2. Install Dependencies

    npm install --legacy-peer-deps

### 3. Configure Environment Variables

Create a `.env` file using `.env.example` in the project root:

    HINDSIGHT_API_KEY=your_hindsight_api_key
    HINDSIGHT_BASE_URL=https://api.hindsight.ai
    HINDSIGHT_BANK_ID=resolveiq-support

### 4. Run the Application

Development:

    npm run dev

Production (Windows):

    tsx.cmd server.ts

Production (Linux):

    npx tsx server.ts

Open your browser:

    http://localhost:3000

Check `package.json` for the actual available scripts.

## Usage

1. Open ResolveIQ.
2. Review the AI-generated classification.
3. Inspect relevant historical memories.
4. Record the actual outcome after verification.
5. Observe how the new experience becomes available to future investigations.

Use the memory comparison feature to compare responses with and without historical memory.

## Hindsight Integration

Hindsight is the central memory layer of ResolveIQ.

| Operation | Purpose |
|---|---|
| Retain | Store support experiences and verified outcomes |
| Recall | Retrieve relevant historical memories |
| Reflect | Identify recurring issues and organizational insights |

Unlike a basic chatbot, ResolveIQ uses accumulated support experiences to inform future recommendations.

## Dataset

The prototype uses public and synthetic customer support data for testing and demonstration.

Synthetic records are fictional and must not be represented as real customer interactions.

## Security

- API keys are stored server-side.
- Customer records use pseudonymous identifiers.
- Sensitive credentials and payment information should never be stored in memory.
- Customer input is treated as untrusted data.

## Project Limitations

ResolveIQ is a prototype intended to demonstrate persistent memory and experience-based support intelligence. Recommendations require human review and are not guaranteed to identify the actual root cause.

## Future Improvements

- Integration with customer support platforms.
- Multi-organization memory isolation.
- Advanced resolution analytics.
- Recurring defect detection.
- Team collaboration and knowledge management.

## Acknowledgements

- [Hindsight by Vectorize](https://github.com/vectorize-io/hindsight)
- [Hindsight Documentation](https://hindsight.vectorize.io/)
- [Vectorize – Agent Memory](https://vectorize.io/what-is-agent-memory)

---
