'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';

type MotionStyle = React.CSSProperties & {
  x?: number | string;
  y?: number | string;
  scale?: number;
  rotate?: number | string;
};

type MotionTransition = {
  duration?: number;
  delay?: number;
  ease?: string | number[];
};

type BaseMotionProps = {
  initial?: MotionStyle;
  animate?: MotionStyle;
  exit?: MotionStyle;
  whileHover?: MotionStyle;
  whileTap?: MotionStyle;
  whileInView?: MotionStyle;
  transition?: MotionTransition;
  viewport?: { once?: boolean; margin?: string };
  variants?: any;
  drag?: boolean | 'x' | 'y';
  observeRef?: React.Ref<any>;
};

type GenericMotionProps<T extends keyof React.JSX.IntrinsicElements> =
  React.JSX.IntrinsicElements[T] &
    BaseMotionProps & {
      style?: React.CSSProperties;
    };

function toTransitionString(transition?: MotionTransition) {
  if (!transition) return undefined;

  const duration =
    typeof transition.duration === 'number' ? transition.duration : 0.45;
  const delay = typeof transition.delay === 'number' ? transition.delay : 0;
  const ease = Array.isArray(transition.ease)
    ? 'cubic-bezier(0.2, 0.8, 0.2, 1)'
    : transition.ease || 'ease';

  return `all ${duration}s ${ease} ${delay}s`;
}

function px(value: number | string) {
  if (typeof value === 'number') return `${value}px`;
  return String(value);
}

function resolveStyle(style?: MotionStyle): React.CSSProperties {
  if (!style) return {};
  const {
    x,
    y,
    scale,
    rotate,
    transform: incomingTransform,
    ...rest
  } = style;

  const transforms: string[] = [];
  if (x !== undefined) transforms.push(`translateX(${px(x)})`);
  if (y !== undefined) transforms.push(`translateY(${px(y)})`);
  if (scale !== undefined) transforms.push(`scale(${scale})`);
  if (rotate !== undefined) transforms.push(`rotate(${px(rotate)})`);
  if (incomingTransform) transforms.push(String(incomingTransform));

  return {
    ...rest,
    ...(transforms.length ? { transform: transforms.join(' ') } : {}),
  };
}

function createMotionComponent<T extends keyof React.JSX.IntrinsicElements>(
  tag: T,
) {
  const MotionComponent = (
    props: GenericMotionProps<T> & { children?: React.ReactNode },
  ) => {
    const {
      initial,
      animate,
      whileHover,
      whileTap,
      whileInView,
      viewport,
      variants,
      transition,
      style,
      drag,
      observeRef,
      onMouseEnter,
      onMouseLeave,
      onMouseDown,
      onMouseUp,
      children,
      ...rest
    } = props as GenericMotionProps<T> & {
      children?: React.ReactNode;
      onMouseEnter?: (event: any) => void;
      onMouseLeave?: (event: any) => void;
      onMouseDown?: (event: any) => void;
      onMouseUp?: (event: any) => void;
    };

    const [hovered, setHovered] = useState(false);
    const [pressed, setPressed] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const internalRef = useRef<HTMLElement>(null);

    useEffect(() => {
      if (!whileInView) {
        setIsInView(true);
        return;
      }

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setIsInView(true);
            if (viewport?.once) observer.disconnect();
          } else if (!viewport?.once) {
            setIsInView(false);
          }
        },
        { 
          rootMargin: viewport?.margin || "0px",
          threshold: 0.1 
        }
      );

      if (internalRef.current) {
        observer.observe(internalRef.current);
      }
      
      return () => observer.disconnect();
    }, [whileInView, viewport]);

    const resolvedStyle = useMemo(() => {
      const baseStyle = resolveStyle(animate || initial);
      const hoverStyle = resolveStyle(whileHover);
      const tapStyle = resolveStyle(whileTap);
      const inViewStyle = resolveStyle(whileInView);
      const transitionStyle = toTransitionString(transition);

      return {
        ...baseStyle,
        ...(isInView ? inViewStyle : {}),
        ...(hovered ? hoverStyle : {}),
        ...(pressed ? tapStyle : {}),
        ...(transitionStyle ? { transition: transitionStyle } : {}),
      };
    }, [
      animate,
      hovered,
      initial,
      pressed,
      isInView,
      transition,
      whileHover,
      whileTap,
      whileInView
    ]);

    const domProps = rest;

    return React.createElement(
      tag,
      {
        ...(domProps as object),
        ref: (node: any) => {
          (internalRef as any).current = node;
          if (observeRef) {
            if (typeof observeRef === 'function') {
              observeRef(node);
            } else if (observeRef && 'current' in observeRef) {
              // eslint-disable-next-line react-hooks/immutability
              (observeRef as any).current = node;
            }
          }
        },
        draggable: drag ? true : (rest as any).draggable,
        style: {
          ...(style || {}),
          ...resolvedStyle,
        },
        onMouseEnter: (event: any) => {
          setHovered(true);
          if (onMouseEnter) onMouseEnter(event);
        },
        onMouseLeave: (event: any) => {
          setHovered(false);
          if (onMouseLeave) onMouseLeave(event);
        },
        onMouseDown: (event: any) => {
          setPressed(true);
          if (onMouseDown) onMouseDown(event);
        },
        onMouseUp: (event: any) => {
          setPressed(false);
          if (onMouseUp) onMouseUp(event);
        },
      },
      children,
    );
  };

  (MotionComponent as any).displayName = `Motion.${String(tag)}`;
  return MotionComponent;
}

const componentCache = new Map<string, React.ComponentType<any>>();

export const motion = new Proxy(
  {},
  {
    get(_target, key: string) {
      if (typeof key !== 'string') return undefined;
      
      if (componentCache.has(key)) {
        return componentCache.get(key);
      }

      const component = createMotionComponent(key as keyof React.JSX.IntrinsicElements);
      componentCache.set(key, component);
      return component;
    },
  },
) as Record<string, React.ComponentType<any>>;

export function AnimatePresence({
  children,
}: {
  children: React.ReactNode;
  mode?: 'wait' | 'sync' | 'popLayout';
}) {
  return <>{children}</>;
}
