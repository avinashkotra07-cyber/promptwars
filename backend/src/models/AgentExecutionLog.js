import mongoose from 'mongoose';

const agentExecutionLogSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, index: true },
    agentName: { type: String, required: true },
    agentNumber: { type: Number, required: true },
    stepOrder: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Success', 'Warning', 'Flagged', 'Error'],
      default: 'Success',
    },
    mode: {
      type: String,
      enum: ['gemini', 'openai', 'deterministic'],
      default: 'deterministic',
    },
    inputPayload: { type: mongoose.Schema.Types.Mixed, default: {} },
    outputPayload: { type: mongoose.Schema.Types.Mixed, default: {} },
    reasoning: { type: String, default: '' },
    durationMs: { type: Number, default: 0 },
    safetyChecksPassed: { type: Boolean, default: true },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

export const AgentExecutionLog = mongoose.model('AgentExecutionLog', agentExecutionLogSchema);
