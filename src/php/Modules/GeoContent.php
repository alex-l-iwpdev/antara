<?php
/**
 * GeoContent Module class file.
 *
 * @package iwpdev/antara
 */


namespace Iwpdev\Antara\Modules;

use Iwpdev\Antara\Api\GeoIpApi;

/**
 * GeoContent Module.
 */
class GeoContent {

	/**
	 * GeoContent action and nonce.
	 */
	const GEO_CONTENT_ACTION_AND_NONCE = 'geo_content';

	/**
	 * GeoContent constructor.
	 */
	public function __construct() {
		add_filter( 'manage_geo-content_posts_columns', [ $this, 'add_shortcode_column' ] );
		add_action( 'manage_geo-content_posts_custom_column', [ $this, 'render_shortcode_column' ], 10, 2 );

		add_shortcode( 'geo_content', [ $this, 'render_shortcode' ] );

		add_action( 'wp_ajax_' . self::GEO_CONTENT_ACTION_AND_NONCE, [ $this, 'get_geo_content' ] );
		add_action( 'wp_ajax_nopriv_' . self::GEO_CONTENT_ACTION_AND_NONCE, [ $this, 'get_geo_content' ] );
	}

	/**
	 * Add shortcode column to geo-content post type.
	 *
	 * @param array $columns Columns.
	 *
	 * @return array
	 */
	public function add_shortcode_column( array $columns ): array {
		$columns['geo_shortcode'] = esc_html__( 'Shortcode', 'bricks' );

		return $columns;
	}

	/**
	 * Render shortcode column content.
	 *
	 * @param string $column  Column name.
	 * @param int    $post_id Post ID.
	 *
	 * @return void
	 */
	public function render_shortcode_column( string $column, int $post_id ): void {
		if ( 'geo_shortcode' === $column ) {
			printf( '<code>[geo_content id=%d]</code>', (int) $post_id );
		}
	}

	/**
	 * Render shortcode
	 *
	 * @param $atts
	 *
	 * @return string
	 */
	public function render_shortcode( $atts ): string {
		$atts = shortcode_atts( [ 'id' => 0 ], is_array( $atts ) ? $atts : [], 'geo_content' );
		$post_id = absint( $atts['id'] );
		$content = get_fields( $post_id, 'geo_content' );

		// Some entries store the repeater rows inside a group named "contents".
		if ( isset( $content['contents'] ) && is_array( $content['contents'] ) ) {
			$content = $content['contents'];
		}

		$has_code_content = false;
		if ( is_array( $content ) ) {
			foreach ( $content as $item ) {
				if ( is_array( $item ) && ! empty( $item['code_content'] ) ) {
					$has_code_content = true;
					break;
				}
			}
		}

		return '<div class="geo-content-shortcode" data-id="' . $post_id . '" data-code="' . ( $has_code_content ? '1' : '0' ) . '"></div>';
	}

	/**
	 * Handles the retrieval of geo-content via an AJAX request.
	 *
	 * @return void
	 */
	public function get_geo_content(): void {
		$raw_ids = isset( $_POST['ids'] ) ? wp_unslash( $_POST['ids'] ) : [];
		if ( is_string( $raw_ids ) ) {
			$raw_ids = explode( ',', $raw_ids );
		}

		$ids = [];
		if ( is_array( $raw_ids ) ) {
			foreach ( $raw_ids as $raw_id ) {
				if ( ! is_scalar( $raw_id ) ) {
					continue;
				}

				$id = filter_var( trim( (string) $raw_id ), FILTER_VALIDATE_INT );
				if ( false !== $id && $id > 0 ) {
					$ids[] = $id;
				}
			}
		}

		$ids = array_values( array_unique( $ids ) );
		if ( empty( $ids ) || count( $ids ) > 100 ) {
			wp_send_json_error(
				[
					'message' => 'Invalid ids',
				]
			);
		}

		$geo_api = new GeoIpApi();
		$ip      = GeoIpApi::get_client_ip();

		$country       = $geo_api->get_geo_info( $ip );
		$country       = strtoupper( $country ?: 'DEFAULT' );
		$location_settings = GeoIpApi::map_country_to_settings( $country );
		$this->remember_location( $location_settings['location'], $location_settings['location_name'] );
		$country_aliases = [
			'ES' => [ 'ES', 'SPAIN', 'ESPANA', 'ESPAÑA' ],
			'BE' => [ 'BE', 'BELGIUM', 'BELGIQUE', 'BELGIE' ],
			'NL' => [ 'NL', 'NETHERLANDS', 'NEDERLAND' ],
			'FR' => [ 'FR', 'FRANCE' ],
		];

		$content_array = [];
		foreach ( $ids as $id ) {
			$post = get_post( $id );
			if ( ! $post || 'geo-content' !== $post->post_type || 'publish' !== $post->post_status ) {
				continue;
			}

			$content = get_fields( $id, 'geo_content' );

			// Check if field is a group with a 'contents' repeater.
			if ( isset( $content['contents'] ) && is_array( $content['contents'] ) ) {
				$content = $content['contents'];
			}

			if ( ! empty( $content ) && is_array( $content ) ) {
				$matched_content = null;
				$default_content = null;

				foreach ( $content as $item ) {
					if ( ! is_array( $item ) ) {
						continue;
					}

					$item_country = isset( $item['country'] ) && is_scalar( $item['country'] ) ? strtoupper( trim( (string) $item['country'] ) ) : '';
					$item_content = ( ! empty( $item['code'] ) && ! empty( $item['code_content'] ) ) ? $item['code_content'] : ( $item['content'] ?? '' );

					$is_match = ( $item_country === $country );
					if ( ! $is_match && isset( $country_aliases[ $country ] ) && in_array( $item_country, $country_aliases[ $country ], true ) ) {
						$is_match = true;
					}

					if ( $is_match ) {
						$matched_content = $item_content;
						break;
					}

					if ( 'DEFAULT' === $item_country ) {
						$default_content = $item_content;
					}

				}

				$final_content = $matched_content ?? $default_content;

				if ( null !== $final_content ) {
					$content_array[] = [
						'id'      => (int) $id,
						'content' => $final_content,
					];
				}
			}
		}

		wp_send_json(
			[
				'success'       => true,
				'data'          => $content_array,
				'location'      => $location_settings['location'],
				'location_name' => $location_settings['location_name'],
			]
		);
	}

	/**
	 * Remember the detected location unless a location cookie already exists.
	 *
	 * @param string $location      Location slug.
	 * @param string $location_name Human-readable location name.
	 * @return void
	 */
	private function remember_location( string $location, string $location_name ): void {
		if ( ! empty( $_COOKIE['location'] ) || headers_sent() ) {
			return;
		}

		$expires = time() + ( 7 * ( defined( 'DAY_IN_SECONDS' ) ? DAY_IN_SECONDS : 86400 ) );
		$options = [
			'expires'  => $expires,
			'path'     => '/',
			'secure'   => is_ssl(),
			'httponly' => false,
			'samesite' => 'Lax',
		];

		setcookie( 'location', $location, $options );
		setcookie( 'location_name', $location_name, $options );
		$_COOKIE['location']      = $location;
		$_COOKIE['location_name'] = $location_name;
	}

}
