declare namespace JSX {
  interface Element {}
  interface IntrinsicElements { [k: string]: any }
  interface ElementChildrenAttribute { children: {} }
  interface ElementAttributesProperty { props: {} }
  interface IntrinsicAttributes { key?: any }
}
declare const process: { env: Record<string, string | undefined> };

declare function React(): any;
declare namespace React {
  type ReactNode = any;
  type ReactElement = any;
  type ComponentProps<T> = any;
  type Context<T> = { Provider: (p: { value: T; children?: any }) => any };
  const Fragment: any;
  function useState<S>(init: S | (() => S)): [S, (v: S | ((p: S) => S)) => void];
  function useRef<T>(init: T): { current: T };
  function useRef<T>(init: T | null): { current: T | null };
  function useRef<T = undefined>(): { current: T | undefined };
  function useEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  function useCallback<T extends (...a: any[]) => any>(fn: T, deps: readonly unknown[]): T;
  function useMemo<T>(fn: () => T, deps: readonly unknown[]): T;
  function createContext<T>(v: T): Context<T>;
  function useContext<T>(c: Context<T>): T;
}
declare module 'react' { export = React; }

declare module 'react-native' {
  export type StyleProp<T> = any;
  export type ViewStyle = any;
  export type TextInputProps = { [k: string]: any };
  export const Pressable: (props: { style?: object | ((s: { pressed: boolean }) => any); [k: string]: any }) => any;
  export const View: any, Text: any, Image: any, ScrollView: any, TextInput: any,
    ActivityIndicator: any, RefreshControl: any, KeyboardAvoidingView: any, StyleSheet: any;
  export const Alert: { alert(title: string, msg?: string, buttons?: any[]): void };
  export const Platform: { OS: string; select<T>(o: { ios?: T; android?: T }): T | undefined };
  export const Linking: { openURL(u: string): Promise<void>; canOpenURL(u: string): Promise<boolean>; openSettings(): Promise<void> };
}
declare module 'expo-router' {
  export function useRouter(): { push(h: any): void; replace(h: any): void; back(): void };
  export function useLocalSearchParams<T = Record<string, string>>(): T;
  export function useSegments(): string[];
  export function useFocusEffect(cb: () => void | (() => void)): void;
  export const Stack: any, Tabs: any;
}
declare module '@expo/vector-icons' { export const Ionicons: any; }
declare module 'react-native-safe-area-context';
declare module 'expo-status-bar';
declare module 'expo-secure-store';
declare module 'expo-image-picker';
declare module 'expo-location';
declare module 'react-native-maps' {
  type Coord = { latitude: number; longitude: number };
  export type Region = Coord & { latitudeDelta: number; longitudeDelta: number };
  export type MapPressEvent = { nativeEvent: { coordinate: Coord } };
  export type MarkerDragStartEndEvent = { nativeEvent: { coordinate: Coord } };
  export default class MapView { props: any; animateToRegion(r: Region, ms?: number): void }
  export const Marker: any;
}
declare module 'socket.io-client' {
  export class Socket {
    connected: boolean;
    on(e: string, l: (...a: any[]) => void): this;
    off(e: string, l?: (...a: any[]) => void): this;
    emit(e: string, ...a: any[]): this;
    disconnect(): this;
    removeAllListeners(): this;
  }
  export function io(url: string, opts?: any): Socket;
}

declare module 'expo-notifications';
declare module 'expo-device';
declare module 'expo-constants';
