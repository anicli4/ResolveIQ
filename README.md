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
- **Memory ON vs OFF:** Demonstrates how persistent memory changes agent responses.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| Backend | Node.js |
| AI Model | Google Gemini |
| Memory System | Hindsight by Vectorize |
| Memory SDK | Hindsight TypeScript SDK |
| Deployment | AWS EC2, Nginx, PM2 |

## How It Works

1. **Submit:** A support representative submits a customer ticket.
2. **Analyze:** Gemini identifies the issue category, priority, and relevant details.
3. **Recall:** Hindsight retrieves related historical experiences.
4. **Compare:** The agent evaluates previous successes, failures, and differences.
5. **Recommend:** Gemini generates investigation steps and a suggested customer response.
6. **Verify:** A human representative records the actual resolution.
7. **Learn:** Hindsight retains the confirmed outcome for future investigations.

## Installation

### Prerequisites

- Node.js 20+
- npm
- Google Gemini API key
- Hindsight Cloud account and API key

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd ResolveIQ
