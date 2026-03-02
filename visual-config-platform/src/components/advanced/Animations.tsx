import React, { useEffect, useRef } from 'react';

// 动画类型
export type AnimationType = 
  | 'fade'
  | 'slide'
  | 'scale'
  | 'rotate'
  | 'pulse'
  | 'waterwave'
  | 'particle'
  | 'blink';

interface AnimationConfig {
  type: AnimationType;
  duration?: number;
  delay?: number;
  loop?: boolean;
  direction?: 'left' | 'right' | 'up' | 'down';
  intensity?: number;
}

// 淡入动画
export const FadeAnimation: React.FC<{
  in: boolean;
  duration?: number;
  children: React.ReactNode;
}> = ({ in: inAnim, duration = 300, children }) => {
  const style: React.CSSProperties = {
    opacity: inAnim ? 1 : 0,
    transition: `opacity ${duration}ms ease-out`
  };
  
  return <div style={style}>{children}</div>;
};

// 滑动动画
export const SlideAnimation: React.FC<{
  in: boolean;
  direction?: 'left' | 'right' | 'up' | 'down';
  distance?: number;
  duration?: number;
  children: React.ReactNode;
}> = ({ in: inAnim, direction = 'up', distance = 20, duration = 300, children }) => {
  const getTransform = () => {
    if (!inAnim) {
      switch (direction) {
        case 'left': return `translateX(-${distance}px)`;
        case 'right': return `translateX(${distance}px)`;
        case 'down': return `translateY(${distance}px)`;
        default: return `translateY(-${distance}px)`;
      }
    }
    return 'translate(0, 0)';
  };
  
  const style: React.CSSProperties = {
    opacity: inAnim ? 1 : 0,
    transform: getTransform(),
    transition: `all ${duration}ms ease-out`
  };
  
  return <div style={style}>{children}</div>;
};

// 缩放动画
export const ScaleAnimation: React.FC<{
  in: boolean;
  duration?: number;
  children: React.ReactNode;
}> = ({ in: inAnim, duration = 300, children }) => {
  const style: React.CSSProperties = {
    opacity: inAnim ? 1 : 0,
    transform: inAnim ? 'scale(1)' : 'scale(0.8)',
    transition: `all ${duration}ms ease-out`
  };
  
  return <div style={style}>{children}</div>;
};

// 脉冲动画
export const PulseAnimation: React.FC<{
  intensity?: number;
  speed?: number;
  children: React.ReactNode;
}> = ({ intensity = 1, speed = 2, children }) => {
  const style: React.CSSProperties = {
    animation: `pulse ${speed}s infinite`,
    keyframes: `
      @keyframes pulse {
        0%, 100% { opacity: ${intensity}; }
        50% { opacity: ${intensity * 0.5}; }
      }
    `
  };
  
  return <div style={style}>{children}</div>;
};

// 闪烁动画
export const BlinkAnimation: React.FC<{
  speed?: number;
  children: React.ReactNode;
}> = ({ speed = 1, children }) => {
  const style: React.CSSProperties = {
    animation: `blink ${speed}s infinite`,
    keyframes: `
      @keyframes blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.3; }
      }
    `
  };
  
  return <div style={style}>{children}</div>;
};

// 水波纹效果
export const WaterWave: React.FC<{
  amplitude?: number;
  frequency?: number;
  speed?: number;
  color?: string;
  children?: React.ReactNode;
}> = ({ 
  amplitude = 10, 
  frequency = 2, 
  speed = 2,
  color = 'rgba(74, 144, 217, 0.3)',
  children 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    let animationId: number;
    let time = 0;
    
    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      
      // 绘制水波
      ctx.beginPath();
      ctx.moveTo(0, height);
      
      for (let x = 0; x <= width; x++) {
        const y = height / 2 + 
          Math.sin(x * frequency * 0.01 + time) * amplitude +
          Math.sin(x * frequency * 0.02 + time * 1.5) * (amplitude / 2);
        ctx.lineTo(x, y);
      }
      
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      
      time += 0.05 * speed;
      animationId = requestAnimationFrame(draw);
    };
    
    draw();
    
    return () => cancelAnimationFrame(animationId);
  }, [amplitude, frequency, speed, color]);
  
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas 
        ref={canvasRef} 
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
      />
      {children}
    </div>
  );
};

// 粒子效果
export const ParticleEffect: React.FC<{
  count?: number;
  speed?: number;
  size?: number;
  color?: string;
  children?: React.ReactNode;
}> = ({ 
  count = 50, 
  speed = 1,
  size = 3,
  color = '#4a90d9',
  children 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // 初始化粒子
    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
    }> = [];
    
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() - 0.5) * speed,
        life: Math.random()
      });
    }
    
    let animationId: number;
    
    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      
      // 绘制粒子
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.01;
        
        // 边界检测
        if (p.x < 0 || p.x > width || p.y < 0 || p.y > height || p.life <= 0) {
          p.x = Math.random() * width;
          p.y = Math.random() * height;
          p.life = 1;
        }
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * p.life, 0, Math.PI * 2);
        ctx.fillStyle = color + Math.floor(p.life * 255).toString(16).padStart(2, '0');
        ctx.fill();
      });
      
      // 绘制粒子连线
      particles.forEach((p1, i) => {
        particles.slice(i + 1).forEach(p2 => {
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < 100) {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = color + Math.floor((1 - dist / 100) * 50).toString(16).padStart(2, '0');
            ctx.stroke();
          }
        });
      });
      
      animationId = requestAnimationFrame(draw);
    };
    
    draw();
    
    return () => cancelAnimationFrame(animationId);
  }, [count, speed, size, color]);
  
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas 
        ref={canvasRef} 
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
      />
      {children}
    </div>
  );
};

// 旋转动画
export const RotateAnimation: React.FC<{
  speed?: number;
  children: React.ReactNode;
}> = ({ speed = 2, children }) => {
  const style: React.CSSProperties = {
    animation: `rotate ${speed}s linear infinite`,
    keyframes: `
      @keyframes rotate {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
    `
  };
  
  return <div style={style}>{children}</div>;
};

// 数字滚动动画
export const NumberRollAnimation: React.FC<{
  value: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
}> = ({ value, duration = 1000, suffix = '', prefix = '' }) => {
  const [displayValue, setDisplayValue] = React.useState(0);
  const prevValue = useRef(value);
  
  useEffect(() => {
    const start = prevValue.current;
    const end = value;
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // 缓动函数
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (end - start) * eased);
      
      setDisplayValue(current);
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    
    animate();
    prevValue.current = value;
  }, [value, duration]);
  
  return <span>{prefix}{displayValue.toLocaleString()}{suffix}</span>;
};

// 动画管理器 - 将动画应用到组件
export const AnimatedComponent: React.FC<{
  animation: AnimationConfig;
  children: React.ReactNode;
}> = ({ animation, children }) => {
  const { type, duration = 300, delay = 0, loop = false, direction = 'up', intensity = 1 } = animation;
  
  const style: React.CSSProperties = {
    animationDelay: `${delay}ms`,
    animationDuration: `${duration}ms`,
    animationIterationCount: loop ? 'infinite' : '1'
  };
  
  switch (type) {
    case 'fade':
      return <FadeAnimation in={true} duration={duration}>{children}</FadeAnimation>;
    
    case 'slide':
      return <SlideAnimation in={true} direction={direction} duration={duration}>{children}</SlideAnimation>;
    
    case 'scale':
      return <ScaleAnimation in={true} duration={duration}>{children}</ScaleAnimation>;
    
    case 'pulse':
      return <PulseAnimation intensity={intensity}>{children}</PulseAnimation>;
    
    case 'blink':
      return <BlinkAnimation speed={duration / 1000}>{children}</BlinkAnimation>;
    
    case 'rotate':
      return <RotateAnimation speed={duration / 1000}>{children}</RotateAnimation>;
    
    case 'waterwave':
      return <WaterWave amplitude={intensity * 10}>{children}</WaterWave>;
    
    case 'particle':
      return <ParticleEffect count={intensity * 20}>{children}</ParticleEffect>;
    
    default:
      return <>{children}</>;
  }
};

export default {
  FadeAnimation,
  SlideAnimation,
  ScaleAnimation,
  PulseAnimation,
  BlinkAnimation,
  WaterWave,
  ParticleEffect,
  RotateAnimation,
  NumberRollAnimation,
  AnimatedComponent
};
