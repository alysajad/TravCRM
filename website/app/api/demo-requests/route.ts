import { handleDemo } from '../../../lib/demo';

export const runtime = 'nodejs';
export async function POST(request: Request) { return handleDemo(request); }
