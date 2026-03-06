import 'package:flutter/material.dart';
import 'features/auth/login_screen.dart';

void main() {
  runApp(const VMBillXMobileApp());
}

class VMBillXMobileApp extends StatelessWidget {
  const VMBillXMobileApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'VMBillX Mobile',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.deepPurple),
        useMaterial3: true,
      ),
      home: const LoginScreen(),
    );
  }
}
