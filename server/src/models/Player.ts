import { PlayerAvatar, PlayerDTO } from '../types';

export const DEFAULT_AVATARS: PlayerAvatar[] = [
  { color: '#FF6B6B', emoji: '🦊' },
  { color: '#4ECDC4', emoji: '🐸' },
  { color: '#FFE66D', emoji: '🐥' },
  { color: '#A78BFA', emoji: '🐙' },
  { color: '#60A5FA', emoji: '🐳' },
  { color: '#F472B6', emoji: '🦩' },
  { color: '#34D399', emoji: '🐢' },
  { color: '#FB923C', emoji: '🐯' },
];

export class Player {
  public readonly id: string;
  public name: string;
  public score: number = 0;
  public roundScore: number = 0;
  public isHost: boolean;
  public isReady: boolean;
  public hasGuessed: boolean = false;
  public avatar: PlayerAvatar;

  constructor(
    id: string,
    name: string,
    options?: { isHost?: boolean; avatar?: PlayerAvatar }
  ) {
    this.id = id;
    this.name = name.trim().slice(0, 20) || 'Player';
    this.isHost = options?.isHost ?? false;
    this.isReady = this.isHost;
    this.avatar =
      options?.avatar ??
      DEFAULT_AVATARS[Math.floor(Math.random() * DEFAULT_AVATARS.length)];
  }

  public addPoints(points: number): void {
    this.score += points;
    this.roundScore += points;
  }

  public resetRoundState(): void {
    this.roundScore = 0;
    this.hasGuessed = false;
  }

  public resetForNewGame(): void {
    this.score = 0;
    this.roundScore = 0;
    this.hasGuessed = false;
    this.isReady = this.isHost;
  }

  public toDTO(): PlayerDTO {
    return {
      id: this.id,
      name: this.name,
      score: this.score,
      roundScore: this.roundScore,
      isHost: this.isHost,
      isReady: this.isReady,
      hasGuessed: this.hasGuessed,
      avatar: this.avatar,
    };
  }
}
