'use client';
import { useState } from 'react';

interface Profile {
  id: number;
  name: string;
}

export default function useProfile() {
  const [data] = useState<Profile[]>([
    {
      id: 1,
      name: 'John Doe',
    },
    {
      id: 2,
      name: 'John Wick',
    },
  ]);

  const handler = (e: unknown): void => {
    console.log(e);
  };
  return {
    data,
    handler,
  };
}
