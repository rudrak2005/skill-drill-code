import { Injectable, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  PLAYBACK_PRESETS,
  VISUALIZATION_PLAYBACK_VERSION,
  generateExecutionTrace,
} from "./playback.utils.js";

@Injectable()
export class PlaybackService {
  private readonly prisma = getPrismaClient();

  async listTraces(userId: string) {
    const traces = await this.prisma.codePlaybackTrace.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        algorithmKey: true,
        metricsJson: true,
        createdAt: true,
      },
    });

    return {
      version: VISUALIZATION_PLAYBACK_VERSION,
      presets: PLAYBACK_PRESETS,
      traces,
    };
  }

  async generateAndSaveTrace(
    userId: string,
    input: {
      algorithmKey?: string;
      title?: string;
      code?: string;
      inputData?: { array?: number[]; target?: number; windowSize?: number };
    },
  ) {
    const generated = generateExecutionTrace(input);
    const saved = await this.prisma.codePlaybackTrace.create({
      data: {
        userId,
        title: input.title?.trim() || generated.title,
        algorithmKey: generated.algorithmKey,
        code: generated.code,
        inputJson: generated.inputData as any,
        framesJson: generated.frames as any,
        metricsJson: generated.metrics as any,
      },
    });

    return {
      version: VISUALIZATION_PLAYBACK_VERSION,
      trace: saved,
    };
  }

  async getTrace(id: string, userId: string) {
    const trace = await this.prisma.codePlaybackTrace.findFirst({
      where: { id, userId },
    });
    if (!trace) {
      throw new NotFoundException(`Playback trace "${id}" not found.`);
    }
    return {
      version: VISUALIZATION_PLAYBACK_VERSION,
      trace,
    };
  }
}
