import { handlePlayback } from './handler.ts';

Deno.serve((request) => handlePlayback(request, Deno.env.toObject()));
