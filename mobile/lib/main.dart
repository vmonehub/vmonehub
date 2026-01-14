import 'package:flutter/material.dart';
import 'features/auth/login_screen.dart';

void main() {
  runApp(const VMarkConnectApp());
}

class VMarkConnectApp extends StatelessWidget {
  const VMarkConnectApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'VM Connect',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.deepPurple),
        useMaterial3: true,
      ),
      home: const LoginScreen(),
    );
  }
}
