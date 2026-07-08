import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ status: 'ok', name: 'QuoteFlow API', version: '2.0' });
}