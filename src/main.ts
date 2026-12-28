import './styles.css';
import { GameManager } from './core/GameManager';
import { UIManager } from './ui/UIManager';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root');
  if (!canvas || !uiRoot) {
    throw new Error('Missing required #game-canvas or #ui-root elements.');
  }

  // Initialize UI first so it subscribes to initial GameManager events
  UIManager.getInstance().init(uiRoot);
  GameManager.getInstance().init(canvas);
}

bootstrap();
