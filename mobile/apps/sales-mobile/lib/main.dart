import 'package:flutter/material.dart';

void main() {
  runApp(const SalesMobileApp());
}

class SalesMobileApp extends StatelessWidget {
  const SalesMobileApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: Center(
          child: Text('Sales Mobile App Bootstrap'),
        ),
      ),
    );
  }
}
