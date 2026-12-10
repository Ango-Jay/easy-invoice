import { render, screen } from '@testing-library/react';
import HomePage from '../src/app/page';

jest.mock('../src/lib/api', () => ({
  apiGet: jest.fn().mockResolvedValue({ status: 'ok' }),
}));

describe('HomePage', () => {
  it('renders the title and API status', async () => {
    render(await HomePage());
    expect(screen.getByRole('heading', { name: 'EasyFast Invoice' })).toBeTruthy();
    expect(screen.getByText('API ok')).toBeTruthy();
  });
});
