import { describe, expect, it } from 'vitest';
import { controlla, nuovaSentinella, segnale, SILENZIO_DI_ESEMPIO as S } from '../src/sentinella';

describe('sentinella', () => {
  it('tace finché il silenzio è tollerabile', () => {
    expect(controlla(nuovaSentinella(0), S).avviso).toBeNull();
  });

  it('avvisa una volta sola quando il segnale manca', () => {
    const primo = controlla(nuovaSentinella(0), S + 1);
    expect(primo.avviso).toContain('segni di vita');
    expect(controlla(primo.sentinella, S + 100).avviso).toBeNull();
  });

  it('dice quando l’impianto torna, poi ricomincia a vegliare', () => {
    const muto = controlla(nuovaSentinella(0), S + 1).sentinella;
    const tornato = segnale(muto, 50);
    expect(tornato.avviso).toContain('tornato');
    expect(segnale(tornato.sentinella, 51).avviso).toBeNull();
    expect(controlla(tornato.sentinella, 51 + S).avviso).not.toBeNull();
  });
});
