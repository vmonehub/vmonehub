class SalesDashboard {
  final String id;
  final String name;
  final double totalEarnings;
  final double pendingPayout;
  final int totalTenants;
  final int pendingCommissions;

  const SalesDashboard({
    required this.id,
    required this.name,
    required this.totalEarnings,
    required this.pendingPayout,
    required this.totalTenants,
    required this.pendingCommissions,
  });

  factory SalesDashboard.fromJson(Map<String, dynamic> json) {
    final activations = json['activations'];
    final commissions = json['commissions'];

    final pendingCount = commissions is List
        ? commissions.where((row) {
            final status =
                (row is Map ? row['status'] : null)?.toString().toUpperCase();
            return status == 'PENDING';
          }).length
        : 0;

    return SalesDashboard(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? 'Sales Executive').toString(),
      totalEarnings: _toDouble(json['totalEarnings']),
      pendingPayout: _toDouble(json['pendingPayout']),
      totalTenants: activations is List ? activations.length : 0,
      pendingCommissions: pendingCount,
    );
  }

  static double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '0') ?? 0;
  }
}
