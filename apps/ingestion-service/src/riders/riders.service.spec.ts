import { RidersService } from './riders.service';
import { RidersRepository } from './riders.repository';

describe('RidersService', () => {
  const availableRiders = [
    { id: 'rider-1', currentStatus: 'AVAILABLE' },
    { id: 'rider-2', currentStatus: 'AVAILABLE' },
  ];

  const repository = { listAvailable: jest.fn() };
  const service = new RidersService(repository as unknown as RidersRepository);

  beforeEach(() => {
    jest.clearAllMocks();
    repository.listAvailable.mockResolvedValue(availableRiders);
  });

  it('returns riders filtered to AVAILABLE', async () => {
    await expect(service.listAll()).resolves.toEqual(availableRiders);
    expect(repository.listAvailable).toHaveBeenCalledTimes(1);
  });
});
